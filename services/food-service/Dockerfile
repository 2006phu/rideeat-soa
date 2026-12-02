FROM python:3.11-slim

WORKDIR /app/services/food-service

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/services/food-service

COPY services/food-service/requirements.txt /app/services/food-service/requirements.txt
RUN pip install --no-cache-dir -r /app/services/food-service/requirements.txt

COPY services/common /app/services/common
COPY services/food-service /app/services/food-service

EXPOSE 8004

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8004"]
