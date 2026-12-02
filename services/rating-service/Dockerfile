FROM python:3.11-slim

WORKDIR /app/services/rating-service

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/services/rating-service

COPY services/rating-service/requirements.txt /app/services/rating-service/requirements.txt
RUN pip install --no-cache-dir -r /app/services/rating-service/requirements.txt

COPY services/common /app/services/common
COPY services/rating-service /app/services/rating-service

EXPOSE 8007

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8007"]
