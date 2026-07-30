import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";

interface Student {
  id: number;
  name: string;
  course: string;
}

interface User {
  id: number;
  username: string;
  message?: string;
}

function Dashboard() {
  const [students, setStudents] = useState<Student[]>([]);
  const [name, setName] = useState("");
  const [course, setCourse] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitLoading, setIsSubmitLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      navigate("/");
      return;
    }
    setUser(JSON.parse(storedUser));
    fetchStudents();
  }, [navigate]);

  const fetchStudents = async () => {
    setIsLoading(true);
    try {
      const res = await API.get("/students");
      setStudents(res.data);
    } catch (err) {
      console.error("Error fetching students:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !course.trim()) return;

    setIsSubmitLoading(true);
    try {
      const res = await API.post("/students", { name, course });
      setStudents((prev) => [...prev, res.data]);
      setName("");
      setCourse("");
    } catch (err) {
      console.error("Error adding student:", err);
    } finally {
      setIsSubmitLoading(false);
    }
  };

  const handleDeleteStudent = async (id: number) => {
    try {
      await API.delete(`/students/${id}`);
      setStudents((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error("Error deleting student:", err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/");
  };

  // Get student name initials for avatars
  const getInitials = (fullName: string) => {
    return fullName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";
  };

  return (
    <>
      <div className="page-bg" />
      <div className="dashboard-container">
        {/* Header */}
        <header className="dashboard-header">
          <div>
            <h1 style={{ fontSize: "1.75rem", margin: 0, fontWeight: 800 }}>Student Management</h1>
            <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
              Manage active student enrollments
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
            {user && (
              <div className="user-profile">
                <div className="user-avatar">
                  {user.username[0].toUpperCase()}
                </div>
                <div style={{ textAlign: "left" }}>
                  <p style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>
                    {user.username}
                  </p>
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "-2px" }}>
                    Administrator
                  </p>
                </div>
              </div>
            )}
            <button onClick={handleLogout} className="btn btn-secondary" style={{ padding: "0.5rem 1rem", fontSize: "0.875rem" }}>
              Logout
            </button>
          </div>
        </header>

        {/* Content Layout */}
        <div className="grid-layout">
          {/* Sidebar Form */}
          <aside>
            <div className="glass-card" style={{ padding: "1.75rem" }}>
              <h3 className="form-title">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                Add Student
              </h3>

              <form onSubmit={handleAddStudent}>
                <div className="form-group">
                  <label htmlFor="student-name">Full Name</label>
                  <input
                    id="student-name"
                    type="text"
                    className="input-field"
                    placeholder="Enter student's name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={isSubmitLoading}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="student-course">Course / Department</label>
                  <input
                    id="student-course"
                    type="text"
                    className="input-field"
                    placeholder="e.g. Computer Science"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    required
                    disabled={isSubmitLoading}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%", marginTop: "0.5rem" }}
                  disabled={isSubmitLoading}
                >
                  {isSubmitLoading ? "Adding..." : "Add Student"}
                </button>
              </form>
            </div>
          </aside>

          {/* Main Area: Student list in Tabular Form */}
          <main>
            <div className="glass-card" style={{ padding: "1.75rem", minHeight: "400px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                <h3 style={{ fontSize: "1.2rem", display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 700 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--accent)" }}>
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  Enrolled Students
                </h3>
                <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)", background: "rgba(255, 255, 255, 0.05)", padding: "0.25rem 0.65rem", borderRadius: "20px", fontWeight: 600 }}>
                  {students.length} Total
                </span>
              </div>

              {isLoading ? (
                <div className="empty-state">
                  <p>Loading student records...</p>
                </div>
              ) : students.length === 0 ? (
                <div className="empty-state">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--text-muted)", marginBottom: "1rem" }}>
                    <circle cx="12" cy="12" r="10" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                  <p>No student records found.</p>
                  <p style={{ fontSize: "0.85rem", marginTop: "0.25rem" }}>Use the form to add new students.</p>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th style={{ width: "80px" }}>ID</th>
                        <th>Student Details</th>
                        <th>Course / Department</th>
                        <th style={{ width: "100px", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td style={{ color: "var(--text-muted)", fontWeight: 500 }}>#{s.id}</td>
                          <td>
                            <div className="student-meta">
                              <div className="student-avatar">
                                {getInitials(s.name)}
                              </div>
                              <span style={{ fontWeight: 600 }}>{s.name}</span>
                            </div>
                          </td>
                          <td>
                            <span className="course-badge">{s.course}</span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button
                              onClick={() => handleDeleteStudent(s.id)}
                              className="btn btn-danger"
                              aria-label={`Delete student ${s.name}`}
                              style={{ padding: "0.5rem", borderRadius: "10px" }}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                <line x1="10" y1="11" x2="10" y2="17" />
                                <line x1="14" y1="11" x2="14" y2="17" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}

export default Dashboard;