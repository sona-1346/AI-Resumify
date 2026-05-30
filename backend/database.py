import sqlite3
import os
import json
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "database.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. User accounts table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            fullname TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # 2. Resumes table (updated to support user ownership)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS resumes (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            title TEXT NOT NULL,
            data TEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Check if user_id column exists in resumes (if table already existed)
    cursor.execute("PRAGMA table_info(resumes)")
    columns = [col[1] for col in cursor.fetchall()]
    if "user_id" not in columns:
        cursor.execute("ALTER TABLE resumes ADD COLUMN user_id TEXT")
        
    conn.commit()
    conn.close()

# --- USER ACCOUNTS DATABASE HELPERS ---

def create_user(user_id: str, fullname: str, email: str, password_hash: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (id, fullname, email, password_hash) VALUES (?, ?, ?, ?)",
            (user_id, fullname, email.lower().strip(), password_hash)
        )
        conn.commit()
        return {"id": user_id, "fullname": fullname, "email": email}
    except sqlite3.IntegrityError:
        return None  # Email already registered
    finally:
        conn.close()

def get_user_by_email(email: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email.lower().strip(),))
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

def get_user_by_id(user_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return None

# --- RESUME DATABASE HELPERS ---

def save_resume(resume_id: str, user_id: str, title: str, data: dict):
    conn = get_db_connection()
    cursor = conn.cursor()
    data_str = json.dumps(data)
    now = datetime.utcnow().isoformat()
    cursor.execute(
        """
        INSERT INTO resumes (id, user_id, title, data, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            user_id = excluded.user_id,
            title = excluded.title,
            data = excluded.data,
            updated_at = excluded.updated_at
        """,
        (resume_id, user_id, title, data_str, now)
    )
    conn.commit()
    conn.close()
    return {"status": "success", "id": resume_id, "title": title}

def load_resumes(user_id: str = None):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    if user_id:
        cursor.execute(
            "SELECT id, title, updated_at FROM resumes WHERE user_id = ? ORDER BY updated_at DESC", 
            (user_id,)
        )
    else:
        cursor.execute(
            "SELECT id, title, updated_at FROM resumes WHERE user_id IS NULL OR user_id = '' ORDER BY updated_at DESC"
        )
        
    rows = cursor.fetchall()
    conn.close()
    
    resumes = []
    for r in rows:
        resumes.append({
            "id": r["id"],
            "title": r["title"],
            "updated_at": r["updated_at"]
        })
    return resumes

def get_resume(resume_id: str, user_id: str = None):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, user_id, title, data, updated_at FROM resumes WHERE id = ?", (resume_id,))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        # Secure ownership check
        row_user_id = row["user_id"]
        if row_user_id and user_id and row_user_id != user_id:
            return None  # Access forbidden
            
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "title": row["title"],
            "data": json.loads(row["data"]),
            "updated_at": row["updated_at"]
        }
    return None

def delete_resume(resume_id: str, user_id: str = None):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check ownership first
    cursor.execute("SELECT user_id FROM resumes WHERE id = ?", (resume_id,))
    row = cursor.fetchone()
    
    if row:
        row_user_id = row["user_id"]
        if row_user_id and user_id and row_user_id != user_id:
            conn.close()
            return {"status": "forbidden", "message": "Cannot delete another user's draft"}
            
        cursor.execute("DELETE FROM resumes WHERE id = ?", (resume_id,))
        conn.commit()
        conn.close()
        return {"status": "success", "id": resume_id}
        
    conn.close()
    return {"status": "not_found"}
