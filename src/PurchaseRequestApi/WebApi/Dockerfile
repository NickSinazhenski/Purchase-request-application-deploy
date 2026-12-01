FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["src/PurchaseRequestApi/WebApi/WebApi.csproj", "src/PurchaseRequestApi/WebApi/"]
COPY ["src/PurchaseRequestApi/Application/Application.csproj", "src/PurchaseRequestApi/Application/"]
COPY ["src/PurchaseRequestApi/Infrastructure/Infrastructure.csproj", "src/PurchaseRequestApi/Infrastructure/"]
COPY ["src/PurchaseRequestApi/Shared/Shared.csproj", "src/PurchaseRequestApi/Shared/"]
RUN dotnet restore "src/PurchaseRequestApi/WebApi/WebApi.csproj"

COPY . .
RUN dotnet publish "src/PurchaseRequestApi/WebApi/WebApi.csproj" \
    --configuration Release \
    --output /app/publish \
    --no-restore \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "WebApi.dll"]
