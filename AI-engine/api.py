from pathlib import Path
import tempfile

from fastapi import FastAPI, File, UploadFile, HTTPException

from authentica.pipeline import VerificationPipeline


app = FastAPI(
    title="Authentica AI Engine",
    version="0.1.0"
)


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "authentica-ai-engine",
        "status": "running"
    }


@app.post("/analyze")
async def analyze_document(file: UploadFile = File(...)):
    allowed_extensions = {
        ".pdf",
        ".png",
        ".jpg",
        ".jpeg",
        ".tif",
        ".tiff"
    }

    extension = Path(file.filename or "").suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {extension}"
        )

    try:
        file_bytes = await file.read()

        if not file_bytes:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty"
            )

        with tempfile.TemporaryDirectory() as temp_dir:

            temp_path = Path(temp_dir) / (
                file.filename or f"document{extension}"
            )

            temp_path.write_bytes(file_bytes)

            pipeline = VerificationPipeline()

            result = pipeline.analyze(temp_path)

            return {
                "success": True,
                "result": result
            }

    except HTTPException:
        raise

    except Exception as error:

        print("AI analysis error:", error)

        raise HTTPException(
            status_code=500,
            detail="AI document analysis failed"
        )