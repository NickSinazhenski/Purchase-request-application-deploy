using Application;
using Infrastructure;
using Infrastructure.Database;
using Infrastructure.CurrencyRatesService;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Serilog;
using System.Text;
using WebApi;
using WebApi.Middleware;


var builder = WebApplication.CreateBuilder(args);

builder.ConfigureProjectsOptions();
builder.Services.PostConfigure<CurrencyExchangeOptions>(options =>
{
    if (!string.IsNullOrEmpty(builder.Configuration["RAILWAY_PROJECT_ID"]))
    {
        options.UseDemoFallback = builder.Configuration.GetValue("CurrencyExchangeOptions:UseDemoFallback", true);
    }
});

using var log = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .WriteTo.Console()
    .WriteTo.File(
    path: "logs/log-.txt",
    rollingInterval: RollingInterval.Day, 
    retainedFileCountLimit: 7            
    )
    .CreateLogger();

builder.Host.UseSerilog(log);

builder.Services.AddSingleton(log);
builder.Services.AddControllers();

builder.Services.AddJwtAuth();
builder.Services.AddAuthorization();

builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "My API",
        Version = "v1"
    });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the JWT access token. Swagger will send it as Bearer token."
    });
    c.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

builder.Services.AddDb(builder.Environment);
builder.Services.AddCurrencyRatesService();
builder.Services.AddMediatr();

var app = builder.Build();

if (app.Environment.IsProduction())
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();

    if (!string.IsNullOrEmpty(builder.Configuration["RAILWAY_PROJECT_ID"]))
    {
        await RailwaySeedCredentials.ApplyAsync(db, builder.Configuration["DEPLOY_ADMIN_PASSWORD"]);
    }
}

app.UseMiddleware<ExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "My API v1");
        c.ConfigObject.AdditionalItems["persistAuthorization"] = true;
    });
}

app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

public partial class Program { }
