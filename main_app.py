import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
import os
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, Field

DB_PATH = "UTH.db"
SECRET_KEY = "thisisarandomshitstring"
ADMIN_REGISTER_CODE = "2354"
ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 5

app = FastAPI()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_conn():
    print("DB:", os.path.abspath(DB_PATH))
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

def hash_password(password: str) -> str:
    raw = password.encode("utf-8")[:72]
    return bcrypt.hashpw(raw, bcrypt.gensalt()).decode("utf-8")
def check_password(password: str, pass_hash: str) -> bool:
    raw = password.encode("utf-8")[:72]
    return bcrypt.checkpw(raw, pass_hash.encode("utf-8"))
def create_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
def get_current_user(token: str = Depends(oauth2_scheme)) -> int:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="توکن نامعتبر یا منقضی شده است",
            headers={"WWW-Authenticate": "Bearer"},
        )
def get_admin_user(user_id: int = Depends(get_current_user)) -> int:
    conn = get_conn()
    row = conn.execute(
        "SELECT is_admin FROM user_info WHERE user_id = ?", (user_id,)
    ).fetchone()
    conn.close()
    if row is None or not row["is_admin"]:
        raise HTTPException(status_code=403, detail="فقط ادمین دسترسی دارد")
    return user_id
def create_user(user_id: int, user_name: str, password: str, is_admin: int):
    conn = get_conn()
    try:
        conn.execute(
            "INSERT INTO user_info (user_id, user_name, pass_hash, is_admin) VALUES (?, ?, ?, ?)",
            (user_id, user_name, hash_password(password), is_admin),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="این شماره دانشجویی قبلاً ثبت شده")
    finally:
        conn.close()


class RegisterIn(BaseModel):
    user_id: int
    user_name: str
    password: str
class AdminRegisterIn(BaseModel):
    user_id: int
    user_name: str
    password: str
    admin_code: str
class FoodIn(BaseModel):
    food_name: str
    food_day: str
    food_meal: str
    food_price: int
class ReserveIn(BaseModel):
    food_id: int
class ListingIn(BaseModel):
    food_id: int
class BuyIn(BaseModel):
    seller_id: int
    food_id: int
class BalanceIn(BaseModel):
    amount: int

@app.get("/me")
def me(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    row = conn.execute(
        "SELECT user_id, user_name, balance, is_admin FROM user_info WHERE user_id = ?",
        (user_id,),
    ).fetchone()
    conn.close()
    if row is None:
        raise HTTPException(status_code=401, detail="کاربر یافت نشد")
    return dict(row)

@app.post("/register", status_code=201)
def register(body: RegisterIn):
    create_user(body.user_id, body.user_name, body.password, 0)
    return {"message": "ثبت‌نام انجام شد"}


@app.post("/register-admin", status_code=201)
def register_admin(body: AdminRegisterIn):
    if not secrets.compare_digest(body.admin_code, ADMIN_REGISTER_CODE):
        raise HTTPException(status_code=403, detail="کد ثبت‌نام ادمین اشتباه است")
    create_user(body.user_id, body.user_name, body.password, 1)
    return {"message": "ثبت‌نام ادمین انجام شد"}


@app.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends()):
    error = HTTPException(status_code=401, detail="شماره دانشجویی یا رمز عبور اشتباه است")
    try:
        user_id = int(form.username)
    except ValueError:
        raise error

    conn = get_conn()
    row = conn.execute(
        "SELECT user_id, pass_hash FROM user_info WHERE user_id = ?",
        (user_id,)).fetchone()
    conn.close()

    if row is None or not check_password(form.password, row["pass_hash"]):
        raise error

    return {"access_token": create_token(row["user_id"]), "token_type": "bearer"}


@app.get("/menu")
def get_menu(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM food_info").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.post("/menu", status_code=201)
def add_food(body: FoodIn, admin_id: int = Depends(get_admin_user)):
    conn = get_conn()
    cur = conn.execute(
        "INSERT INTO food_info (food_name, food_day, food_meal, food_price) VALUES (?, ?, ?, ?)",
        (body.food_name, body.food_day, body.food_meal, body.food_price),
    )
    conn.commit()
    food_id = cur.lastrowid
    conn.close()
    return {"message": "غذا به منو اضافه شد", "food_id": food_id}


@app.put("/menu/{food_id}")
def update_food(food_id: int, body: FoodIn, admin_id: int = Depends(get_admin_user)):
    conn = get_conn()
    cur = conn.execute(
        "UPDATE food_info SET food_name = ?, food_day = ?, food_meal = ?, food_price = ? WHERE food_id = ?",
        (body.food_name, body.food_day, body.food_meal, body.food_price, food_id),
    )
    conn.commit()
    updated = cur.rowcount
    conn.close()
    if updated == 0:
        raise HTTPException(status_code=404, detail="چنین غذایی در منو نیست")
    return {"message": "غذا ویرایش شد"}

@app.get("/my-reservations")
def my_reservations(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT f.food_id, f.food_name, f.food_day, f.food_meal, f.food_price
        FROM reserve r
        JOIN food_info f ON r.food_id = f.food_id
        WHERE r.user_id = ?
        AND NOT EXISTS (
            SELECT 1 FROM listing l
            WHERE l.user_id = r.user_id AND l.food_id = r.food_id
        )
        """,
        (user_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/reserve", status_code=201)
def reserve(body: ReserveIn, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    try:
        food = conn.execute(
            "SELECT food_id FROM food_info WHERE food_id = ?", (body.food_id,)
        ).fetchone()
        if food is None:
            raise HTTPException(status_code=404, detail="چنین غذایی در منو نیست")

        conn.execute(
            "INSERT INTO reserve (user_id, food_id) VALUES (?, ?)",
            (user_id, body.food_id),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="این غذا را قبلاً رزرو کرده‌اید")
    finally:
        conn.close()
    return {"message": "رزرو انجام شد"}

@app.post("/addbalance")
def add_balance(body: BalanceIn, user_id: int = Depends(get_current_user)):
    if body.amount < 0 or body.amount > 100000:
        raise HTTPException(status_code=400, detail="مقدار باید بین 1 تا 100000 باشد")
    conn = get_conn()
    conn.execute(
        "UPDATE user_info SET balance = balance + ? WHERE user_id = ?",
        (body.amount, user_id),
    )
    conn.commit()
    conn.close()
    return {"Message": "انجام شد"}

@app.post("/listing", status_code=201)
def add_listing(body: ListingIn, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    try:
        owned = conn.execute(
            "SELECT 1 FROM reserve WHERE user_id = ? AND food_id = ?",
            (user_id, body.food_id),).fetchone()
        if owned is None:
            raise HTTPException(status_code=404, detail="این غذا جزو رزروهای شما نیست")

        conn.execute("INSERT INTO listing (user_id, food_id) VALUES (?, ?)",(user_id, body.food_id))  
        conn.commit()     
        #conn.execute("DELETE FROM reserve WHERE user_id = ? AND food_id = ?", (user_id, body.food_id))
        #conn.commit()

    except sqlite3.IntegrityError as e:
        raise HTTPException(status_code=409, detail="این غذا قبلاً برای فروش گذاشته شده")
    finally:
        conn.close()
    return {"message": "غذا برای فروش گذاشته شد"}

@app.get("/listing")
def get_listings(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT l.user_id AS seller_id, f.food_id, f.food_name,
            f.food_day, f.food_meal, f.food_price
        FROM listing l
        JOIN food_info f ON l.food_id = f.food_id
        WHERE l.user_id != ?
        """,
        (user_id,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.get("/my-listings")
def my_listings(user_id: int = Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT f.food_id, f.food_name, f.food_day, f.food_meal, f.food_price
        FROM listing l
        JOIN food_info f ON l.food_id = f.food_id
        WHERE l.user_id = ?
        """,
        (user_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/buy")
def buy(body: BuyIn, buyer_id: int = Depends(get_current_user)):
    if body.seller_id == buyer_id:
        raise HTTPException(status_code=400, detail="این آگهی متعلق به شماست و نمی‌توانید آن را خریداری کنید")

    conn = get_conn()
    try:
        with conn:
            claimed = conn.execute(
                "DELETE FROM listing WHERE user_id = ? AND food_id = ?",
                (body.seller_id, body.food_id),
            ).rowcount
            if claimed == 0:
                raise HTTPException(
                    status_code=404, detail="این آگهی وجود ندارد یا قبلاً فروخته شده"
                )
            
            clash = conn.execute(
                """
                SELECT 1 FROM reserve r
                JOIN food_info f ON r.food_id = f.food_id
                JOIN food_info t ON t.food_id = ?
                WHERE r.user_id = ? AND f.food_day = t.food_day AND f.food_meal = t.food_meal
                AND NOT EXISTS (
                SELECT 1 FROM listing l
                WHERE l.user_id = r.user_id AND l.food_id = r.food_id
                )
                """,
                (body.food_id, buyer_id),
            ).fetchone()
            if clash is not None:
                raise HTTPException(
                    status_code=409, detail="برای این روز و وعده از قبل غذا دارید"
                )
            price = conn.execute(
                "SELECT food_price FROM food_info WHERE food_id = ?", (body.food_id,)
            ).fetchone()["food_price"]

            paid = conn.execute(
                "UPDATE user_info SET balance = balance - ? WHERE user_id = ? AND balance >= ?",
                (price, buyer_id, price),
            ).rowcount
            if paid == 0:
                raise HTTPException(status_code=402, detail="موجودی کافی نیست")

            conn.execute(
                "UPDATE user_info SET balance = balance + ? WHERE user_id = ?",
                (price, body.seller_id),
            )
            conn.execute(
                "UPDATE reserve SET user_id = ? WHERE user_id = ? AND food_id = ?",
                (buyer_id, body.seller_id, body.food_id),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="شما این وعده را خریداری کرده اید")
    finally:
        conn.close()

    return {"message": "خرید انجام شد"}

@app.delete("/listing/{food_id}")
def cancel_listing(food_id: int, user_id: int = Depends(get_current_user)):
    conn = get_conn()
    cur = conn.execute(
        "DELETE FROM listing WHERE user_id = ? AND food_id = ?", (user_id, food_id)
    )
    conn.commit()
    removed = cur.rowcount
    conn.close()
    if removed == 0:
        raise HTTPException(status_code=404, detail="چنین آگهی‌ای از شما وجود ندارد")
    return {"message": "آگهی لغو شد"}

