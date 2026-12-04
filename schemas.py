from pydantic import Field, BaseModel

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
    amount: int = Field(gt=0, le=100000)
