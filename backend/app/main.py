import json, os
from datetime import date
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .db import init_db, db, log

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
app = FastAPI(title="ApplyFlow API", version="1.0.0",
              description="AI-powered placement application assistant")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173","http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    init_db()

class ProfileIn(BaseModel):
    full_name: str = ""
    email: str = ""
    college: str = ""
    degree: str = ""
    department: str = ""
    cgpa: Optional[float] = Field(default=None, ge=0, le=10)
    graduation_year: Optional[int] = None
    skills: list[str] = []
    preferred_roles: list[str] = []

class JobIn(BaseModel):
    job_description: str = Field(min_length=20)
    company: Optional[str] = None
    role: Optional[str] = None
    required_skills: list[str] = []
    minimum_cgpa: Optional[float] = None
    eligible_branches: list[str] = []
    graduation_year: Optional[int] = None
    deadline: Optional[str] = None
    application_link: Optional[str] = None
    location: Optional[str] = None

class StatusIn(BaseModel):
    status: str

class ApprovalIn(BaseModel):
    decision: str

def parse_list(s):
    try: return json.loads(s or "[]")
    except Exception: return []

def profile_dict(row):
    d = dict(row)
    d["skills"] = parse_list(d.get("skills"))
    d["preferred_roles"] = parse_list(d.get("preferred_roles"))
    return d

@app.get("/")
def home():
    return {"message":"Welcome to ApplyFlow!", "status":"running"}

@app.get("/api/health")
def health():
    return {"status":"healthy", "application":"ApplyFlow"}

@app.get("/api/profile")
def get_profile():
    with db() as con:
        return profile_dict(con.execute("SELECT * FROM profile WHERE id=1").fetchone())

@app.put("/api/profile")
def save_profile(p: ProfileIn):
    with db() as con:
        con.execute("""UPDATE profile SET full_name=?,email=?,college=?,degree=?,department=?,
        cgpa=?,graduation_year=?,skills=?,preferred_roles=? WHERE id=1""",
        (p.full_name,p.email,p.college,p.degree,p.department,p.cgpa,p.graduation_year,
         json.dumps(p.skills),json.dumps(p.preferred_roles)))
    log("Student profile updated", p.full_name or "Profile saved")
    return {"message":"Profile saved","profile":p.model_dump()}

def extract_with_groq(description):
    key = os.getenv("GROQ_API_KEY")
    if not key:
        raise HTTPException(503, "Groq is not configured. Add GROQ_API_KEY to backend/.env.")
    try:
        from groq import Groq
        client = Groq(api_key=key)
        model = os.getenv("GROQ_MODEL","openai/gpt-oss-120b")
        prompt = """Extract only facts explicitly present in this job description.
Return JSON with keys: company, role, required_skills (array), minimum_cgpa (number or null),
eligible_branches (array), graduation_year (integer or null), deadline (YYYY-MM-DD or null),
application_link, location. Use null/empty arrays for unknowns. Do not infer missing requirements.
JOB DESCRIPTION:
""" + description
        result = client.chat.completions.create(
            model=model, temperature=0.1,
            response_format={"type":"json_object"},
            messages=[{"role":"system","content":"You extract job facts accurately. Never invent facts."},
                      {"role":"user","content":prompt}])
        return json.loads(result.choices[0].message.content)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(502, f"Groq extraction failed: {str(e)[:250]}")

@app.post("/api/analyze")
def analyze(job: JobIn):
    data = extract_with_groq(job.job_description)
    # Explicitly supplied structured fields can fill gaps for testing/manual correction.
    for k in ["company","role","required_skills","minimum_cgpa","eligible_branches",
              "graduation_year","deadline","application_link","location"]:
        val = getattr(job,k)
        if val not in (None, []):
            data[k] = val
    with db() as con:
        cur = con.execute("""INSERT INTO jobs(company,role,description,skills,minimum_cgpa,branches,
        graduation_year,deadline,application_link,location) VALUES(?,?,?,?,?,?,?,?,?,?)""",
        (data.get("company"),data.get("role"),job.job_description,json.dumps(data.get("required_skills",[])),
         data.get("minimum_cgpa"),json.dumps(data.get("eligible_branches",[])),data.get("graduation_year"),
         data.get("deadline"),data.get("application_link"),data.get("location")))
        job_id = cur.lastrowid
        profile = profile_dict(con.execute("SELECT * FROM profile WHERE id=1").fetchone())
    result = evaluate(data, profile)
    log("Job requirements extracted", f"{data.get('company') or 'Unknown company'} — {data.get('role') or 'Unknown role'}")
    log("Eligibility evaluated", result["status"])
    return {"job_id":job_id, "extracted":data, "eligibility":result}

def evaluate(job, p):
    matched, failed, missing = [], [], []
    if job.get("minimum_cgpa") is not None:
        if p.get("cgpa") is None: missing.append("Your CGPA is not present in your profile.")
        elif p["cgpa"] >= job["minimum_cgpa"]: matched.append(f"CGPA {p['cgpa']} meets minimum {job['minimum_cgpa']}.")
        else: failed.append(f"CGPA {p['cgpa']} is below minimum {job['minimum_cgpa']}.")
    if job.get("eligible_branches"):
        if not p.get("department"): missing.append("Your department is missing from your profile.")
        elif any(b.lower() in p["department"].lower() or p["department"].lower() in b.lower() for b in job["eligible_branches"]):
            matched.append("Your department matches an eligible branch.")
        else: failed.append("Your department is not listed among eligible branches.")
    if job.get("graduation_year"):
        if not p.get("graduation_year"): missing.append("Your graduation year is missing from your profile.")
        elif p["graduation_year"] == job["graduation_year"]: matched.append("Your graduation year matches.")
        else: failed.append(f"Graduation year {p['graduation_year']} does not match {job['graduation_year']}.")
    req = [x.lower() for x in job.get("required_skills",[])]
    have = [x.lower() for x in p.get("skills",[])]
    if req:
        overlap = [x for x in req if any(x in h or h in x for h in have)]
        absent = [x for x in req if x not in overlap]
        if overlap: matched.append("Matching skills: " + ", ".join(overlap))
        if absent: missing.append("Skills to review / not listed in profile: " + ", ".join(absent))
    status = "NOT ELIGIBLE" if failed else ("NEEDS MORE INFORMATION" if missing else "ELIGIBLE")
    return {"status":status,"matched":matched,"failed":failed,"missing":missing,
            "explanation": ("Some mandatory criteria are not met." if failed else
            "More profile information or skill confirmation is needed." if missing else
            "All extracted, checkable criteria match your profile.")}

@app.get("/api/jobs")
def jobs():
    with db() as con:
        rows = con.execute("SELECT * FROM jobs ORDER BY id DESC").fetchall()
    out=[]
    for r in rows:
        d=dict(r); d["required_skills"]=parse_list(d.pop("skills")); d["eligible_branches"]=parse_list(d.pop("branches")); out.append(d)
    return out

@app.post("/api/applications")
def add_application(payload: dict):
    job_id = payload.get("job_id")
    with db() as con:
        j = con.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
        if not j: raise HTTPException(404,"Job not found")
        cur=con.execute("""INSERT INTO applications(job_id,company,role,eligibility,deadline,application_link)
        VALUES(?,?,?,?,?,?)""",(job_id,j["company"],j["role"],payload.get("eligibility","NEEDS MORE INFORMATION"),
        j["deadline"],j["application_link"]))
        aid=cur.lastrowid
    log("Opportunity added to tracker", f"{j['company'] or 'Company'} — {j['role'] or 'Role'}")
    return {"id":aid,"message":"Opportunity saved to tracker"}

@app.get("/api/applications")
def applications():
    with db() as con: return [dict(r) for r in con.execute("SELECT * FROM applications ORDER BY id DESC")]

@app.patch("/api/applications/{aid}")
def update_application(aid:int, s:StatusIn):
    allowed={"Interested","Applied","Interview","Offer","Rejected","Withdrawn"}
    if s.status not in allowed: raise HTTPException(400,"Invalid application status")
    with db() as con:
        cur=con.execute("UPDATE applications SET status=? WHERE id=?",(s.status,aid))
        if not cur.rowcount: raise HTTPException(404,"Application not found")
    log("Application status updated",f"Application #{aid}: {s.status}")
    return {"message":"Status updated"}

@app.delete("/api/applications/{aid}")
def delete_application(aid:int):
    with db() as con:
        cur=con.execute("DELETE FROM applications WHERE id=?",(aid,))
        if not cur.rowcount: raise HTTPException(404,"Application not found")
    log("Application removed",f"Application #{aid}")
    return {"message":"Application deleted"}

@app.get("/api/activities")
def activities():
    with db() as con: return [dict(r) for r in con.execute("SELECT * FROM activities ORDER BY id DESC LIMIT 100")]

@app.post("/api/approvals")
def request_approval(payload: dict):
    action=payload.get("action","Save opportunity to ApplyFlow tracker")
    destination=payload.get("destination","ApplyFlow tracker")
    data_shared=payload.get("data_shared","Company, role, deadline and application link")
    with db() as con:
        cur=con.execute("INSERT INTO approvals(action,destination,data_shared) VALUES(?,?,?)",(action,destination,data_shared))
        aid=cur.lastrowid
    log("Human approval requested",action)
    return {"id":aid,"status":"Pending"}

@app.get("/api/approvals")
def approvals():
    with db() as con: return [dict(r) for r in con.execute("SELECT * FROM approvals ORDER BY id DESC")]

@app.post("/api/approvals/{aid}/decision")
def decide_approval(aid:int, body:ApprovalIn):
    if body.decision not in {"Approve","Reject"}: raise HTTPException(400,"Decision must be Approve or Reject")
    with db() as con:
        row=con.execute("SELECT * FROM approvals WHERE id=?",(aid,)).fetchone()
        if not row: raise HTTPException(404,"Approval not found")
        if row["status"] != "Pending": raise HTTPException(409,"This approval has already been resolved")
        if body.decision=="Approve":
            # Verifiable in-app action: create an in-app reminder for the approved proposal.
            result="Approved action executed: an in-app reminder was created."
            con.execute("INSERT INTO reminders(title,due_date) VALUES(?,NULL)",(row["action"],))
            status="Executed"
        else:
            result="Action rejected; nothing was executed."
            status="Rejected"
        con.execute("UPDATE approvals SET status=?,result=?,resolved_at=CURRENT_TIMESTAMP WHERE id=?",(status,result,aid))
    log("Approval decision",f"{body.decision}: {row['action']}")
    if body.decision=="Approve": log("Approved action executed",result)
    return {"status":status,"result":result}

@app.get("/api/reminders")
def reminders():
    with db() as con: return [dict(r) for r in con.execute("SELECT * FROM reminders ORDER BY completed,due_date")]

@app.post("/api/reminders")
def create_reminder(payload: dict):
    title=payload.get("title","Placement deadline")
    due=payload.get("due_date")
    with db() as con:
        cur=con.execute("INSERT INTO reminders(title,due_date) VALUES(?,?)",(title,due))
        rid=cur.lastrowid
    log("Reminder created",title)
    return {"id":rid,"message":"Reminder created"}

@app.patch("/api/reminders/{rid}")
def complete_reminder(rid:int):
    with db() as con:
        cur=con.execute("UPDATE reminders SET completed=1 WHERE id=?",(rid,))
        if not cur.rowcount: raise HTTPException(404,"Reminder not found")
    log("Reminder completed",f"Reminder #{rid}")
    return {"message":"Reminder completed"}

@app.get("/api/dashboard")
def dashboard():
    with db() as con:
        total=con.execute("SELECT COUNT(*) FROM jobs").fetchone()[0]
        tracked=con.execute("SELECT COUNT(*) FROM applications").fetchone()[0]
        upcoming=con.execute("SELECT COUNT(*) FROM reminders WHERE completed=0").fetchone()[0]
        eligible=con.execute("SELECT COUNT(*) FROM applications WHERE eligibility='ELIGIBLE'").fetchone()[0]
        recent=[dict(r) for r in con.execute("SELECT * FROM activities ORDER BY id DESC LIMIT 5")]
    return {"jobs_analyzed":total,"tracked":tracked,"eligible":eligible,"upcoming_reminders":upcoming,"recent_activity":recent}
