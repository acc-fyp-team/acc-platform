# Two stages: the first one compiles the app, the second one only runs it.
# Keeping them apart means the published image carries the runtime but not the
# SDK, the source code or the build tools, so it stays small.

# ---- build ----------------------------------------------------------------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# The project file is copied on its own first. Docker caches each step, so as
# long as the dependencies have not changed, the restore below is reused and
# does not run again on every code change.
COPY Backend.csproj ./
RUN dotnet restore

COPY . ./
RUN dotnet publish -c Release -o /app/publish --no-restore

# ---- run ------------------------------------------------------------------
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish ./

# Render routes traffic to this port inside the container.
ENV ASPNETCORE_URLS=http://0.0.0.0:10000
EXPOSE 10000

ENTRYPOINT ["dotnet", "Backend.dll"]
