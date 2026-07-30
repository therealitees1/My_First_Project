# Scaffolding a Cryptocurrency Management System

This guide outlines the step-by-step process to build a modern, high-performance Cryptocurrency Management system. The architecture is styled after your current technology stack:
*   **Backend**: C# ASP.NET Core Web API, Entity Framework Core (EF Core), and SQL Server.
*   **Frontend**: React, TypeScript, Vite, and Axios for API requests.

---

## 🏗️ Architecture Design

```
[ Frontend (React + Vite) ] 
       │ (Axios API calls via HTTP)
       ▼
[ Backend (ASP.NET Core Web API) ]
       │ (Entity Framework Core)
       ▼
[ Database (SQL Server) ]
```

---

## 🛠️ Step 1: Scaffolding the Backend (.NET Web API)

### 1. Initialize Project
Create a directory for your application and initialize the Web API project using the .NET CLI:
```powershell
mkdir crypto-app
cd crypto-app
dotnet new webapi -n CryptoApi
cd CryptoApi
```

### 2. Install Required Dependencies
Add the Entity Framework Core packages for SQL Server support and tooling:
```powershell
dotnet add package Microsoft.EntityFrameworkCore.SqlServer
dotnet add package Microsoft.EntityFrameworkCore.Tools
```

### 3. Create the Database Models
Create a `Models` folder and define your data entities:

**`Models/Asset.cs`**:
```csharp
namespace CryptoApi.Models;

public class Asset
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty; // e.g. "Bitcoin"
    public string Symbol { get; set; } = string.Empty; // e.g. "BTC"
    public decimal Balance { get; set; } // Amount held
    public decimal AveragePurchasePrice { get; set; } // For calculating ROI
}
```

**`Models/Transaction.cs`**:
```csharp
namespace CryptoApi.Models;

public class Transaction
{
    public int Id { get; set; }
    public string Symbol { get; set; } = string.Empty; // e.g. "BTC"
    public string Type { get; set; } = string.Empty; // "BUY" or "SELL"
    public decimal Amount { get; set; }
    public decimal PriceAtTransaction { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
```

### 4. Configure Data Access Context
Create a `Data` folder and configure the Entity Framework context:

**`Data/AppDbContext.cs`**:
```csharp
using Microsoft.EntityFrameworkCore;
using CryptoApi.Models;

namespace CryptoApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) {}

    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<Transaction> Transactions => Set<Transaction>();
}
```

### 5. Configure Settings & Connections
Define your SQL Server connection string in **`appsettings.json`**:
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\mssqllocaldb;Database=CryptoDb;Trusted_Connection=True;MultipleActiveResultSets=true"
  },
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning"
    }
  },
  "AllowedHosts": "*"
}
```

### 6. Set Up Program Entrypoint & CORS
Modify **`Program.cs`** to configure connection services, controllers, and add CORS permissions:
```csharp
using Microsoft.EntityFrameworkCore;
using CryptoApi.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

// Configure EF Core with SQL Server
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Allow Frontend React Connection
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend",
        policy => policy.WithOrigins("http://localhost:5173")
                        .AllowAnyHeader()
                        .AllowAnyMethod());
});

var app = builder.Build();

app.UseCors("AllowFrontend");
app.UseAuthorization();
app.MapControllers();

app.Run();
```

### 7. Run Initial Migrations
Scaffold and execute database migrations:
```powershell
dotnet ef migrations add InitialCreate
dotnet ef database update
```

---

## ⚡ Step 2: Scaffolding the Frontend (React + Vite)

### 1. Initialize React Frontend
In the root `crypto-app` folder (outside the backend folder), initialize React with TypeScript:
```powershell
cd ..
npm create vite@latest crypto-frontend -- --template react-ts
cd crypto-frontend
npm install
```

### 2. Install Axios for Requests
```powershell
npm install axios
```

### 3. Create the API client
Configure a reusable Axios endpoint client.

**`src/services/api.ts`**:
```typescript
import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5110/api", // Make sure this matches your backend API address
});

export default API;
```

---

## 📊 Step 3: Implement Core Functionality

### 1. Backend Controller (`Controllers/PortfolioController.cs`)
Implement endpoints for viewing holdings and booking transactions:
```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using CryptoApi.Data;
using CryptoApi.Models;

namespace CryptoApi.Controllers;

[ApiController]
[Route("api/portfolio")]
public class PortfolioController : ControllerBase
{
    private readonly AppDbContext _context;

    public PortfolioController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetPortfolio()
    {
        var assets = await _context.Assets.ToListAsync();
        return Ok(assets);
    }

    [HttpPost("transaction")]
    public async Task<IActionResult> RecordTransaction(Transaction transaction)
    {
        // Add transaction ledger entry
        _context.Transactions.Add(transaction);

        // Update corresponding Asset balances
        var asset = await _context.Assets
            .FirstOrDefaultAsync(a => a.Symbol == transaction.Symbol);

        if (asset == null)
        {
            asset = new Asset { Symbol = transaction.Symbol, Name = transaction.Symbol };
            _context.Assets.Add(asset);
        }

        if (transaction.Type.ToUpper() == "BUY")
        {
            decimal totalCost = (asset.Balance * asset.AveragePurchasePrice) + (transaction.Amount * transaction.PriceAtTransaction);
            asset.Balance += transaction.Amount;
            asset.AveragePurchasePrice = asset.Balance > 0 ? totalCost / asset.Balance : 0;
        }
        else if (transaction.Type.ToUpper() == "SELL")
        {
            if (asset.Balance < transaction.Amount)
                return BadRequest("Insufficient asset balance.");
            asset.Balance -= transaction.Amount;
        }

        await _context.SaveChangesAsync();
        return Ok(new { message = "Transaction completed", asset });
    }
}
```

### 2. Frontend Dashboard Table (`src/pages/Dashboard.tsx`)
Create a modern, clean table view to display holdings:
```typescript
import { useEffect, useState } from "react";
import API from "../services/api";

interface Asset {
  id: number;
  name: string;
  symbol: string;
  balance: number;
  averagePurchasePrice: number;
}

export default function Dashboard() {
  const [portfolio, setPortfolio] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get("/portfolio")
      .then((res) => setPortfolio(res.data))
      .catch((err) => console.error("Error loading portfolio:", err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-container">
      <h2>Crypto Portfolio</h2>
      {loading ? (
        <p>Loading balance...</p>
      ) : (
        <div className="table-wrapper">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Asset Name</th>
                <th>Balance</th>
                <th>Avg Buy Price</th>
                <th>Total Investment</th>
              </tr>
            </thead>
            <tbody>
              {portfolio.map((asset) => (
                <tr key={asset.id}>
                  <td><span className="course-badge">{asset.symbol}</span></td>
                  <td><strong>{asset.name}</strong></td>
                  <td>{asset.balance}</td>
                  <td>${asset.averagePurchasePrice.toFixed(2)}</td>
                  <td>${(asset.balance * asset.averagePurchasePrice).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```
