import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  ScanSearch,
  BriefcaseBusiness,
  UserRound,
  Activity,
  ShieldCheck,
  Bell,
  ArrowUpRight,
  Plus,
  CheckCircle2,
  Clock3,
  AlertCircle,
  RefreshCw,
  Trash2,
  Save,
  Sparkles,
  GraduationCap
} from 'lucide-react';

const API = 'http://127.0.0.1:8000/api';

async function req(path: string, opts: any = {}) {
  const r = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.detail || 'Request failed');
  return d;
}

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [dash, setDash] = useState<any>({});
  const [profile, setProfile] = useState<any>({ skills: [], preferred_roles: [] });
  const [jobs, setJobs] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [acts, setActs] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);

  const [description, setDescription] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('');

  // This ref tracks unsaved profile edits without relying on a stale
  // state value inside the automatic refresh interval.
  const profileDirty = useRef(false);

  const refresh = async () => {
    try {
      const [d, p, j, a, l, ap, r] = await Promise.all([
        req('/dashboard'),
        req('/profile'),
        req('/jobs'),
        req('/applications'),
        req('/activities'),
        req('/approvals'),
        req('/reminders')
      ]);

      setDash(d);

      // Never replace the form contents while the user has unsaved edits.
      if (!profileDirty.current) {
        setProfile(p);
      }

      setJobs(j);
      setApps(a);
      setActs(l);
      setApprovals(ap);
      setReminders(r);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      refresh();
    }, 12000);

    return () => clearInterval(t);
  }, []);

  const notify = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(''), 3000);
  };

  const analyze = async () => {
    setBusy(true);
    setError('');
    setAnalysis(null);

    try {
      const x = await req('/analyze', {
        method: 'POST',
        body: JSON.stringify({ job_description: description })
      });
      setAnalysis(x);
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async () => {
    try {
      await req('/profile', {
        method: 'PUT',
        body: JSON.stringify(profile)
      });

      // The server now has the latest form values, so it is safe to refresh.
      profileDirty.current = false;
      notify('Profile saved');
      await refresh();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const nav = [
    ['Dashboard', LayoutDashboard],
    ['AI Job Analyzer', ScanSearch],
    ['Application Tracker', BriefcaseBusiness],
    ['Student Profile', UserRound],
    ['Agent Activity', Activity],
    ['Approval Center', ShieldCheck],
    ['Reminders', Bell]
  ] as any[];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark"><Sparkles size={20} /></div>
          <div>
            <b>ApplyFlow</b>
            <small>PLACEMENT AUTOPILOT</small>
          </div>
        </div>

        <div className="navlabel">WORKSPACE</div>

        {nav.map(([n, I]) => (
          <button
            key={n}
            className={'nav ' + (page === n ? 'active' : '')}
            onClick={() => {
              setPage(n);
              setError('');
            }}
          >
            <I size={18} />
            {n}
            {n === 'Approval Center' &&
              approvals.filter(x => x.status === 'Pending').length > 0 && (
                <span className="count">
                  {approvals.filter(x => x.status === 'Pending').length}
                </span>
              )}
          </button>
        ))}

        <div className="sidebottom">
          <div className="profilemini">
            <div className="avatar">
              {(profile.full_name || 'S').slice(0, 1).toUpperCase()}
            </div>
            <div>
              <b>{profile.full_name || 'Student profile'}</b>
              <small>{profile.department || 'Complete your profile'}</small>
            </div>
          </div>
          <div className="sidefoot">Built for students, powered by AI.</div>
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <div className="eyebrow">YOUR CAREER WORKSPACE</div>
            <h1>{page}</h1>
          </div>
          <div className="headright">
            <span className="statusdot"></span>
            Local workspace
            <button className="iconbtn" onClick={refresh}>
              <RefreshCw size={17} />
            </button>
          </div>
        </header>

        {error && (
          <div className="alert">
            <AlertCircle size={17} />
            {error}
            <button onClick={() => setError('')}>×</button>
          </div>
        )}

        {toast && (
          <div className="toast">
            <CheckCircle2 size={16} />
            {toast}
          </div>
        )}

        {page === 'Dashboard' && (
          <>
            <section className="welcome">
              <div>
                <span className="pill">
                  <Sparkles size={13} /> YOUR PLACEMENT COPILOT
                </span>
                <h2>Your placement journey,<br /><em>on autopilot.</em></h2>
                <p>
                  Turn placement notifications into clear next steps. Analyze roles,
                  check eligibility and keep every opportunity organized.
                </p>
                <button className="primary" onClick={() => setPage('AI Job Analyzer')}>
                  Analyze a job <ArrowUpRight size={16} />
                </button>
              </div>
              <div className="welcome-art">
                <div className="orbit o1"></div>
                <div className="orbit o2"></div>
                <div className="orb"><GraduationCap size={52} /></div>
                <div className="float f1">✦ AI insights</div>
                <div className="float f2">✓ Eligibility checked</div>
              </div>
            </section>

            <div className="stats">
              {[
                ['Jobs analyzed', dash.jobs_analyzed || 0, ScanSearch],
                ['Eligible opportunities', dash.eligible || 0, CheckCircle2],
                ['Applications tracked', dash.tracked || 0, BriefcaseBusiness],
                ['Open reminders', dash.upcoming_reminders || 0, Bell]
              ].map(([l, v, I]: any) => (
                <div className="stat" key={l}>
                  <div className="stathead">{l}<I size={17} /></div>
                  <strong>{v}</strong>
                  <small>All-time in this workspace</small>
                </div>
              ))}
            </div>

            <div className="sectionhead">
              <div>
                <h3>Recent agent activity</h3>
                <p>Actions recorded by ApplyFlow</p>
              </div>
              <button className="textbtn" onClick={() => setPage('Agent Activity')}>
                View activity <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="panel">
              {dash.recent_activity?.length ? (
                dash.recent_activity.map((a: any) => (
                  <div className="activityrow" key={a.id || a.created_at}>
                    <div className="activityicon"><Sparkles size={16} /></div>
                    <div><b>{a.event}</b><small>{a.detail}</small></div>
                    <time>{a.created_at}</time>
                  </div>
                ))
              ) : (
                <div className="empty">
                  No activity yet. Analyze your first placement opportunity to get started.
                </div>
              )}
            </div>
          </>
        )}

        {page === 'AI Job Analyzer' && (
          <>
            <div className="intro">
              <h2>Understand a job before you apply.</h2>
              <p>
                Paste a placement description. ApplyFlow extracts the requirements
                with Groq and checks them against your saved profile.
              </p>
            </div>

            <div className="panel analyzer">
              <label>JOB DESCRIPTION</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Paste the complete job description here..."
              ></textarea>
              <div className="formfoot">
                <small>Include eligibility, skills and deadline details where available.</small>
                <button
                  className="primary"
                  disabled={busy || description.length < 20}
                  onClick={analyze}
                >
                  {busy ? 'Analyzing...' : 'Analyze with AI'} <Sparkles size={16} />
                </button>
              </div>
            </div>

            {analysis && (
              <div className="result">
                <div className="resulttop">
                  <div>
                    <span className="eyebrow">ANALYSIS COMPLETE</span>
                    <h3>
                      {analysis.extracted.company || 'Company not specified'} ·{' '}
                      {analysis.extracted.role || 'Role not specified'}
                    </h3>
                  </div>
                  <span className={'elig ' + analysis.eligibility.status.replaceAll(' ', '-')}>
                    {analysis.eligibility.status}
                  </span>
                </div>

                <p>{analysis.eligibility.explanation}</p>

                <div className="detailsgrid">
                  {[
                    ['Minimum CGPA', analysis.extracted.minimum_cgpa ?? 'Not specified'],
                    ['Eligible branches', analysis.extracted.eligible_branches?.join(', ') || 'Not specified'],
                    ['Graduation year', analysis.extracted.graduation_year ?? 'Not specified'],
                    ['Deadline', analysis.extracted.deadline || 'Not specified'],
                    ['Location', analysis.extracted.location || 'Not specified'],
                    ['Skills', analysis.extracted.required_skills?.join(', ') || 'Not specified']
                  ].map(([a, b]) => (
                    <div key={a}><small>{a}</small><b>{b}</b></div>
                  ))}
                </div>

                <div className="checks">
                  <div>
                    <b className="green">Matched</b>
                    {analysis.eligibility.matched.map((x: string) => <p key={x}>✓ {x}</p>)}
                  </div>
                  <div>
                    <b className="red">Not met</b>
                    {analysis.eligibility.failed.map((x: string) => <p key={x}>× {x}</p>)}
                  </div>
                  <div>
                    <b className="amber">Needs review</b>
                    {analysis.eligibility.missing.map((x: string) => <p key={x}>• {x}</p>)}
                  </div>
                </div>

                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      await req('/applications', {
                        method: 'POST',
                        body: JSON.stringify({
                          job_id: analysis.job_id,
                          eligibility: analysis.eligibility.status
                        })
                      });
                      notify('Added to application tracker');
                      refresh();
                    } catch (e: any) {
                      setError(e.message);
                    }
                  }}
                >
                  Add to tracker <Plus size={16} />
                </button>
              </div>
            )}
          </>
        )}

        {page === 'Student Profile' && (
          <div className="panel formpanel">
            <div className="sectionhead">
              <div>
                <h3>Your student profile</h3>
                <p>Eligibility checks use this information. Keep it accurate.</p>
              </div>
            </div>

            <div className="formgrid">
              {[
                ['full_name', 'Full name'],
                ['email', 'Email'],
                ['college', 'College'],
                ['degree', 'Degree'],
                ['department', 'Department / Branch'],
                ['cgpa', 'CGPA'],
                ['graduation_year', 'Graduation year'],
                ['skills', 'Skills (comma separated)'],
                ['preferred_roles', 'Preferred roles (comma separated)']
              ].map(([k, l]) => (
                <label key={k}>
                  {l}
                  <input
                    value={
                      Array.isArray(profile[k])
                        ? profile[k].join(', ')
                        : profile[k] ?? ''
                    }
                    onChange={e => {
                      const value = e.target.value;
                      profileDirty.current = true;

                      setProfile((previous: any) => ({
                        ...previous,
                        [k]: ['skills', 'preferred_roles'].includes(k)
                          ? value.split(',').map(x => x.trim()).filter(Boolean)
                          : ['cgpa', 'graduation_year'].includes(k)
                            ? (value === '' ? null : Number(value))
                            : value
                      }));
                    }}
                  />
                </label>
              ))}
            </div>

            <button className="primary" onClick={saveProfile}>
              <Save size={16} /> Save profile
            </button>
          </div>
        )}

        {page === 'Application Tracker' && (
          <div className="panel">
            <div className="sectionhead">
              <div>
                <h3>Your opportunities</h3>
                <p>Track progress from interest to offer.</p>
              </div>
            </div>

            {apps.length ? apps.map(a => (
              <div className="trackerrow" key={a.id}>
                <div className="companylogo">{(a.company || '?').slice(0, 1)}</div>
                <div className="trackermain">
                  <b>{a.role || 'Role not specified'}</b>
                  <small>
                    {a.company || 'Company not specified'} · {a.eligibility} ·
                    Deadline: {a.deadline || 'Not specified'}
                  </small>
                </div>
                <select
                  value={a.status}
                  onChange={async e => {
                    await req('/applications/' + a.id, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: e.target.value })
                    });
                    refresh();
                  }}
                >
                  {['Interested', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'].map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button
                  className="iconbtn"
                  onClick={async () => {
                    await req('/applications/' + a.id, { method: 'DELETE' });
                    refresh();
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )) : (
              <div className="empty">
                No applications saved yet. Analyze a job and add it to your tracker.
              </div>
            )}
          </div>
        )}

        {page === 'Agent Activity' && (
          <div className="panel">
            <div className="sectionhead">
              <div>
                <h3>Agent activity log</h3>
                <p>A record of actions performed inside this workspace.</p>
              </div>
            </div>

            {acts.length ? acts.map(a => (
              <div className="activityrow" key={a.id || a.created_at}>
                <div className="activityicon"><Activity size={16} /></div>
                <div><b>{a.event}</b><small>{a.detail}</small></div>
                <time>{a.created_at}</time>
              </div>
            )) : <div className="empty">No activity recorded yet.</div>}
          </div>
        )}

        {page === 'Approval Center' && (
          <div className="panel">
            <div className="sectionhead">
              <div>
                <h3>Human approval</h3>
                <p>ApplyFlow waits for your decision before executing a proposed action.</p>
              </div>
              <button
                className="primary"
                onClick={async () => {
                  await req('/approvals', {
                    method: 'POST',
                    body: JSON.stringify({
                      action: 'Create an in-app placement follow-up reminder',
                      destination: 'ApplyFlow reminders',
                      data_shared: 'The proposed action text only; no external data sharing.'
                    })
                  });
                  refresh();
                }}
              >
                <Plus size={16} /> New approval
              </button>
            </div>

            {approvals.length ? approvals.map(a => (
              <div className="approvalrow" key={a.id}>
                <div>
                  <b>{a.action}</b>
                  <small>Destination: {a.destination} · Data: {a.data_shared}</small>
                  <small className="muted">{a.result || 'Awaiting your decision'}</small>
                </div>
                <span className="tag">{a.status}</span>
                {a.status === 'Pending' && (
                  <div className="actions">
                    <button
                      className="approve"
                      onClick={async () => {
                        const x = await req('/approvals/' + a.id + '/decision', {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'Approve' })
                        });
                        notify(x.result);
                        refresh();
                      }}
                    >
                      Approve & execute
                    </button>
                    <button
                      className="reject"
                      onClick={async () => {
                        await req('/approvals/' + a.id + '/decision', {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'Reject' })
                        });
                        refresh();
                      }}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            )) : <div className="empty">No approval requests. Create one to see the approval workflow.</div>}
          </div>
        )}

        {page === 'Reminders' && (
          <>
            <div className="panel">
              <h3>Create a reminder</h3>
              <div className="remform">
                <input
                  placeholder="Reminder title"
                  value={remTitle}
                  onChange={e => setRemTitle(e.target.value)}
                />
                <input
                  type="date"
                  value={remDate}
                  onChange={e => setRemDate(e.target.value)}
                />
                <button
                  className="primary"
                  onClick={async () => {
                    if (!remTitle.trim()) return;
                    await req('/reminders', {
                      method: 'POST',
                      body: JSON.stringify({
                        title: remTitle,
                        due_date: remDate || null
                      })
                    });
                    setRemTitle('');
                    setRemDate('');
                    refresh();
                  }}
                >
                  Add reminder <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="panel reminderlist">
              {reminders.length ? reminders.map(r => (
                <div className="trackerrow" key={r.id}>
                  <div className="activityicon"><Bell size={16} /></div>
                  <div className="trackermain">
                    <b>{r.title}</b>
                    <small>{r.due_date || 'No date set'}</small>
                  </div>
                  {r.completed ? (
                    <span className="tag">Completed</span>
                  ) : (
                    <button
                      className="approve"
                      onClick={async () => {
                        await req('/reminders/' + r.id, { method: 'PATCH' });
                        refresh();
                      }}
                    >
                      Mark complete
                    </button>
                  )}
                </div>
              )) : <div className="empty">No reminders yet.</div>}
            </div>
          </>
        )}

        <footer>
          ApplyFlow · A student-built placement productivity project
          <span>Local data stays on your machine</span>
        </footer>
      </main>
    </div>
  );
}
