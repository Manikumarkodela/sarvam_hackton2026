from fastapi import FastAPI

app = FastAPI(title="KisanMitra AI")


@app.get("/health")
def health():
    return {"status": "ok"}
