# Build stage: has the Go compiler.
FROM golang:1.27.5-alpine AS build
WORKDIR /src
# Dependencies first: this layer is reused until go.mod changes.
COPY go.mod go.sum ./
RUN go mod download
COPY . .
# A static program without debug data, so the final image stays small.
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/ ./cmd/server ./cmd/seed

# Final stage: only the two programs. No compiler, no source code.
FROM alpine:3.25
COPY --from=build /out/ /usr/local/bin/
# Not root: a break-in could not change the system.
USER nobody
EXPOSE 8000
CMD ["server"]
