FROM python:3.11-slim

WORKDIR /app/services/notification-service

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/services/notification-service

COPY services/notification-service/requirements.txt /app/services/notification-service/requirements.txt
RUN pip install --no-cache-dir -r /app/services/notification-service/requirements.txt

COPY services/common /app/services/common
COPY services/notification-service /app/services/notification-service

EXPOSE 8009

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8009"]
