from fastapi import APIRouter, HTTPException


router = APIRouter(prefix="/login")


@router.get("")
def get_login():
    return {"message": "login endpoint OK"}