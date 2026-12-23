from fastapi import APIRouter, Depends, HTTPException

from shared.auth.adapter.inbound.api.v1.router.google_auth_router import require_admin
from spokes.Launcher.feature.adapter.outbound.file_storage_adapter import StorageConfigError, StorageError
from spokes.Launcher.feature.adapter.inbound.api.v1.schema.feature_schema import (
    FileRows,
    RowsRequest,
    UploadRequest,
    UploadResult,
)
from spokes.Launcher.feature.use_cases.interactors.feature_interactor import FeatureService

router = APIRouter(prefix="/feature")

@router.get("")
def get_feature():
    return {"message": "feature endpoint OK"}


# 파일 업로드: 올린 CSV·엑셀(.xlsx, .xls) 파일을 저장소(로컬 data 폴더 또는 Supabase Storage)에 저장하고,
# 저장소에서 다시 읽어 파일마다 행·열 수, 열 이름, 앞 5행을 돌려준다.
# 관리자 전용: 비로그인 401, 관리자가 아니면 403. (검사가 먼저라 거부된 요청은 저장소에 닿지 않는다)
@router.post("/upload", dependencies=[Depends(require_admin)])
def upload_files(payload: UploadRequest) -> UploadResult:
    try:
        result = FeatureService().save_files(
            [file.model_dump() for file in payload.files]
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except StorageConfigError as error:
        raise HTTPException(status_code=503, detail=str(error))
    except StorageError as error:
        raise HTTPException(status_code=502, detail=str(error))
    return UploadResult(**result)


# 전체 보기: 저장소에 저장된 파일 하나의 모든 행을 돌려준다. (엑셀은 첫 번째 시트) 관리자 전용.
@router.post("/rows", dependencies=[Depends(require_admin)])
def get_all_rows(payload: RowsRequest) -> FileRows:
    try:
        result = FeatureService().extract_all_rows(payload.filename)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="저장된 파일을 찾을 수 없습니다. 다시 올려 주세요.")
    except StorageConfigError as error:
        raise HTTPException(status_code=503, detail=str(error))
    except StorageError as error:
        raise HTTPException(status_code=502, detail=str(error))
    return FileRows(**result)
