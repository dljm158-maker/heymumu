from fastapi import APIRouter, HTTPException

from Launcher.feature.model.feature_model import (
    FileRows,
    RowsRequest,
    UploadRequest,
    UploadResult,
)
from Launcher.feature.service.feature_service import UploadService

router = APIRouter(prefix="/feature")

@router.get("")
def get_feature():
    return {"message": "feature endpoint OK"}


# 파일 업로드: 올린 CSV·엑셀(.xlsx, .xls) 파일을 backend/Launcher/feature/data에 저장하고,
# 파일마다 행·열 수, 열 이름, 앞 5행을 돌려준다.
@router.post("/upload")
def upload_files(payload: UploadRequest) -> UploadResult:
    try:
        result = UploadService().save_files(
            [file.model_dump() for file in payload.files]
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="파일을 서버에 저장하지 못했습니다.")
    return UploadResult(**result)


# 전체 보기: 올린 파일 하나의 모든 행을 돌려준다. (엑셀은 첫 번째 시트)
@router.post("/rows")
def get_all_rows(payload: RowsRequest) -> FileRows:
    try:
        result = UploadService().extract_all_rows(payload.file.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    return FileRows(**result)
