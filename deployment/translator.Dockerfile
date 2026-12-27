# Build context: translator/
FROM python:3.12-slim AS app
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py test_app.py ./

# IndicTrans2 by AI4Bharat (MIT), 215 MB, converted for the processor. Fixed version, checked after the download.
FROM alpine AS model
ARG SOURCE=https://huggingface.co/zaidwhys/indictrans2-en-indic-dist-200M-ct2-int8/resolve/abf8512c45febe9cc9fbb30ee781bb3be4f18956
WORKDIR /model
RUN apk add --no-cache curl && \
    curl -fsSL --retry 5 --retry-all-errors --remote-name-all "$SOURCE/{LICENSE,config.json,model.SRC,model.TGT,model.bin,source_vocabulary.json,target_vocabulary.json}" && \
    printf '%s  %s\n' \
      c2cbf665f6a11655291641f6cf4bf047bd86bdec0c7ea368f948bc8a01b27c8d model.bin \
      3cedc5cbcc740369b76201942a0f096fec7287fee039b55bdb956f301235b914 model.SRC \
      ac9257c8e76b8b607705b959cc3d075656ea33032f7a974e467b8941df6e98d4 model.TGT | sha256sum -c

FROM app
COPY --from=model /model /model
USER nobody
EXPOSE 8000
HEALTHCHECK --interval=10s --start-period=60s CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health', timeout=5)"]
CMD ["python", "app.py"]
