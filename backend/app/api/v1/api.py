"""API v1 routes."""

from fastapi import APIRouter

from app.modules.literature import router as literature_router

# Create API v1 router
api_router = APIRouter(prefix="/v1")

# Include module routers
api_router.include_router(literature_router)

# Health check endpoint
@api_router.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "version": "1.0.0",
        "timestamp": "2024-01-01T00:00:00Z"  # Will be updated with actual timestamp
    }
