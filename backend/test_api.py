from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)
def test_health():
    assert client.get("/api/health").status_code == 200
def test_profile_roundtrip():
    payload={"full_name":"Demo Student","email":"demo@example.com","college":"Demo College",
    "degree":"B.Tech","department":"AI & DS","cgpa":8.0,"graduation_year":2027,
    "skills":["Python","SQL"],"preferred_roles":["Backend Developer"]}
    assert client.put("/api/profile",json=payload).status_code == 200
    assert client.get("/api/profile").json()["department"] == "AI & DS"
