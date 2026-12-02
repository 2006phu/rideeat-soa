FROM python:3.11-slim

WORKDIR /app/services/ride-service

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/services/ride-service

COPY services/ride-service/requirements.txt /app/services/ride-service/requirements.txt
RUN pip install --no-cache-dir -r /app/services/ride-service/requirements.txt

COPY services/common /app/services/common
COPY services/ride-service /app/services/ride-service

EXPOSE 8003

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8003"]
