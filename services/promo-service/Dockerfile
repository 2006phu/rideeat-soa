FROM python:3.11-slim

WORKDIR /app/services/promo-service

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/services/promo-service

COPY services/promo-service/requirements.txt /app/services/promo-service/requirements.txt
RUN pip install --no-cache-dir -r /app/services/promo-service/requirements.txt

COPY services/common /app/services/common
COPY services/promo-service /app/services/promo-service

EXPOSE 8008

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8008"]
