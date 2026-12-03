import sqlite3

conn = sqlite3.connect("UTH.db")
conn.execute("PRAGMA foreign_keys = ON")
cur = conn.cursor()

cur.executescript("""
    CREATE TABLE IF NOT EXISTS user_info (
    user_id INTEGER PRIMARY KEY,
    user_name TEXT NOT NULL,
    balance INTEGER DEfAULT 0,
    pass_hash TEXT);
    
    CREATE TABLE IF NOT EXISTS food_info (
    food_id INTEGER PRIMARY KEY AUTOINCREMENT,
    food_name TEXT,
    food_day TEXT,
    food_meal TEXT,
    food_price INTEGER);
    
    CREATE TABLE IF NOT EXISTS reserve (
    user_id INTEGER,
    food_id INTEGER,
    FOREIGN KEY (user_id) REFERENCES user_info(user_id),
    FOREIGN KEY (food_id) REFERENCES food_info(food_id))
    """)


"""cur.executemany(
    "INSERT INTO food_info (food_name, food_day, food_meal, food_price) VALUES (?, ?, ?, ?)",
    foods,
)
conn.commit()"""
#cur.execute("DROP TABLE user_info")
#cur.execute("INSERT INTO user_info (user_id, user_name, balance) VALUES (?, ?, ?)", (40313131, "Ali", 100000))
conn.commit()



lunch = [
    ("چلوکباب کوبیده", "شنبه", "ناهار", 120000),
    ("زرشک‌پلو با مرغ", "شنبه", "ناهار", 95000),
    ("قورمه‌سبزی", "یکشنبه", "ناهار", 80000),
    ("عدس‌پلو", "یکشنبه", "ناهار", 60000),
    ("قیمه", "دوشنبه", "ناهار", 80000),
    ("چلوجوجه", "دوشنبه", "ناهار", 105000),
    ("خورشت کرفس", "سه‌شنبه", "ناهار", 80000),
    ("استانبولی‌پلو", "سه‌شنبه", "ناهار", 70000),
    ("باقالی‌پلو با ماهیچه", "چهارشنبه", "ناهار", 150000),
    ("کوکو سبزی", "چهارشنبه", "ناهار", 55000),
]

dinner = [
    ("آش رشته", "شنبه", "شام", 40000),
    ("کتلت با نان", "یکشنبه", "شام", 50000),
    ("عدسی", "دوشنبه", "شام", 35000),
    ("کوکو سیب‌زمینی", "سه‌شنبه", "شام", 45000),
    ("ماکارونی", "چهارشنبه", "شام", 55000),
]

breakfast = [
    ("نان و پنیر و چای", "شنبه", "صبحانه", 25000),
    ("نیمرو", "یکشنبه", "صبحانه", 30000),
    ("حلیم", "دوشنبه", "صبحانه", 35000),
    ("نان و کره و مربا", "سه‌شنبه", "صبحانه", 25000),
    ("املت", "چهارشنبه", "صبحانه", 35000),
]

conn = sqlite3.connect("UTH.db")
conn.execute("PRAGMA foreign_keys = ON")

query = "INSERT INTO food_info (food_name, food_day, food_meal, food_price) VALUES (?, ?, ?, ?)"
for foods in (lunch, dinner, breakfast):
    conn.executemany(query, foods)

conn.commit()
print(conn.execute("SELECT COUNT(*) FROM food_info").fetchone())
conn.close()