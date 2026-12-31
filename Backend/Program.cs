using System.Text;
using Backend.Auth;
using Backend.Data;
using Backend.Repositories;
using Backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

const string CorsPolicy = "AccCors";

builder.Services.AddControllers();

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

// The web app runs on a different address from the API, so the browser treats it
// as a different site and blocks the calls unless the API says they are allowed.
// Locally that address is the Vite dev server; once deployed it is the hosted
// web app. The list comes from configuration so the same code serves both:
// a comma-separated value in Cors:AllowedOrigins, or the defaults below.
var configuredOrigins = builder.Configuration["Cors:AllowedOrigins"];

var allowedOrigins = string.IsNullOrWhiteSpace(configuredOrigins)
    ? ["http://localhost:5173", "http://127.0.0.1:5173"]
    : configuredOrigins
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy(CorsPolicy, policy =>
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod());
});

// Database: PostgreSQL on Neon.
// The connection string is never kept in the repo. Locally it lives in
// dotnet user-secrets; on the server it comes from an environment variable.
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Our own classes, registered so the framework can hand them to controllers.
builder.Services.AddSingleton<TokenService>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IPermissionRepository, PermissionRepository>();
builder.Services.AddScoped<IClientRepository, ClientRepository>();
builder.Services.AddScoped<IEmployeeRepository, EmployeeRepository>();
builder.Services.AddScoped<IPendingActionRepository, PendingActionRepository>();
builder.Services.AddScoped<IAuditRepository, AuditRepository>();
builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
builder.Services.AddScoped<IMaterialRepository, MaterialRepository>();
builder.Services.AddScoped<IMaterialRequestRepository, MaterialRequestRepository>();
builder.Services.AddScoped<ISupplierRepository, SupplierRepository>();
builder.Services.AddScoped<IAssignmentRepository, AssignmentRepository>();
builder.Services.AddScoped<ISearchRepository, SearchRepository>();
builder.Services.AddScoped<IAttendanceRepository, AttendanceRepository>();
builder.Services.AddScoped<IPurchaseOrderRepository, PurchaseOrderRepository>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IPermissionService, PermissionService>();
builder.Services.AddScoped<IClientService, ClientService>();
builder.Services.AddScoped<IEmployeeService, EmployeeService>();
builder.Services.AddScoped<IPendingActionService, PendingActionService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<IProjectService, ProjectService>();
builder.Services.AddScoped<IMaterialService, MaterialService>();
builder.Services.AddScoped<IMaterialRequestService, MaterialRequestService>();
builder.Services.AddScoped<ISupplierService, SupplierService>();
builder.Services.AddScoped<IAssignmentService, AssignmentService>();
builder.Services.AddScoped<ISearchService, SearchService>();
builder.Services.AddScoped<IAttendanceService, AttendanceService>();
builder.Services.AddScoped<IFieldService, FieldService>();
builder.Services.AddScoped<IPurchaseOrderService, PurchaseOrderService>();

// Every request carrying a token is checked against these rules before it reaches a controller.
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!))
        };
    });

builder.Services.AddAuthorization();

var app = builder.Build();

// Bring the database up to date with the migrations in this build, then create
// the first admin account if there are no users yet. On a fresh deployment the
// database is empty, so without this there would be no tables and no way in.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await DbSeeder.SeedAdminAsync(db, app.Configuration);
}

// Browsable API docs at /scalar/v1, and the raw description at /openapi/v1.json.
app.MapOpenApi();
app.MapScalarApiReference();

// CORS runs first so the browser's preflight check is answered.
app.UseCors(CorsPolicy);

// Only locally. In production the host terminates HTTPS at its own edge and
// forwards plain HTTP to the container, so redirecting here would send the
// caller round in a loop.
if (app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

// Order matters: find out who the caller is, then check what they may do.
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// A plain endpoint the host can call to check that the app is alive.
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();
