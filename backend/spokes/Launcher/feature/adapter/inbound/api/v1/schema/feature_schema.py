from pydantic import BaseModel, Field

# 한 번에 올릴 수 있는 파일 수 (프런트 file-upload.tsx의 MAX_FILES와 같다)
UPLOAD_MAX_FILES = 5

class FeatureModel:
    
    def __init__(self):
        pass


# ── 파일 업로드·저장 (POST /feature/upload) ──

# 올린 CSV·엑셀 파일 하나: 파일 이름과 base64로 바꾼 내용
class UploadedFile(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_base64: str = Field(min_length=1)


class UploadRequest(BaseModel):
    files: list[UploadedFile] = Field(min_length=1, max_length=UPLOAD_MAX_FILES)


# 파일 하나를 읽은 요약(엑셀은 첫 번째 시트). preview_rows의 키는 열 이름이다.
class FileSummary(BaseModel):
    filename: str
    row_count: int
    column_count: int
    columns: list[str]
    preview_rows: list[dict[str, str | None]]


class UploadResult(BaseModel):
    files: list[FileSummary]


# ── 전체 보기 (POST /feature/rows) ──

# 저장소에 저장된 파일 이름으로 모든 행을 요청한다.
class RowsRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=200)


# 파일 하나의 모든 행(엑셀은 첫 번째 시트). rows의 키는 열 이름이다.
class FileRows(BaseModel):
    filename: str
    row_count: int
    columns: list[str]
    rows: list[dict[str, str | None]]
