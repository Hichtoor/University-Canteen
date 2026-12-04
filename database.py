import sqlite3

DB_PATH = "UTH.db"

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_conn()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS user_info (
            user_id   INTEGER PRIMARY KEY,
            user_name TEXT NOT NULL,
            pass_hash TEXT NOT NULL,
            balance   INTEGER NOT NULL DEFAULT 0,
            is_admin  INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS food_info (
            food_id    INTEGER PRIMARY KEY AUTOINCREMENT,
            food_name  TEXT NOT NULL,
            food_day   TEXT NOT NULL,
            food_meal  TEXT NOT NULL,
            food_price INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reserve (
            user_id INTEGER NOT NULL,
            food_id INTEGER NOT NULL,
            PRIMARY KEY (user_id, food_id),
            FOREIGN KEY (user_id) REFERENCES user_info(user_id),
            FOREIGN KEY (food_id) REFERENCES food_info(food_id)
        );

        CREATE TABLE IF NOT EXISTS listing (
            user_id INTEGER NOT NULL,
            food_id INTEGER NOT NULL,
            PRIMARY KEY (user_id, food_id),
            FOREIGN KEY (user_id, food_id) REFERENCES reserve(user_id, food_id)
        );

    """)
    conn.close()

init_db()