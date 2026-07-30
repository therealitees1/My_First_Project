# Step-by-Step Tutorial: Building a Cryptocurrency Management App

This tutorial guides you through building a Cryptocurrency Portfolio Management app from scratch. You will build a C# ASP.NET Core Web API backend (using EF Core and SQL Server) and a React + TypeScript frontend powered by Vite and Axios.

---

## 📋 Prerequisites
Before you start, make sure you have the following installed:
1. **.NET SDK** (version 8.0, 9.0, or 10.0) -> [Download](https://dotnet.microsoft.com/download)
2. **Node.js** (version 18+ or 20+) -> [Download](https://nodejs.org/)
3. **SQL Server LocalDB** (usually installed with Visual Studio, or standalone)
4. **VS Code** (or Visual Studio) with C# and React extensions installed.

---

## 📂 Project Structure
We will create a root folder called `crypto-portfolio` containing:
*   `crypto-api/` (Backend C# Project)
*   `crypto-frontend/` (Frontend React Project)

---

## 🛠️ Phase 1: Build the C# Web API Backend

### Step 1.1: Create Project Folder and Scaffold Web API
Open your terminal (PowerShell or Command Prompt) and run:
```powershell
# Create root folder
mkdir crypto-portfolio
cd crypto-portfolio

# Scaffold new C# Web API project
dotnet new webapi -n crypto-api
cd crypto-api
```

### Step 1.2: Install Entity Framework (EF) Core Packages
Install the required packages to connect to SQL Server and run database migrations:
```powershell
dotnet add package Microsoft.EntityFrameworkCore.SqlServer
dotnet add package Microsoft.EntityFrameworkCore.Tools
```

### Step 1.3: Create Database Entities (Models)
Create a folder named `Models` inside `crypto-api`.

Create **`Models/Asset.cs`** to track owned coins:
```csharp
namespace crypto_api.Models;

public class Asset
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;            // e.g., "Bitcoin"
    public string Symbol { get; set; } = string.Empty;          // e.g., "BTC"
    public decimal Balance { get; set; }                       // Amount owned (e.g., 0.45)
    public decimal AveragePurchasePrice { get; set; }          // Average price bought at ($)
}
```

Create **`Models/Transaction.cs`** to log buy/sell actions:
```csharp
using System;

namespace crypto_api.Models;

public class Transaction
{
    public int Id { get; set; }
    public string Symbol { get; set; } = string.Empty;          // e.g., "BTC"
    public string Type { get; set; } = string.Empty;            // "BUY" or "SELL"
    public decimal Amount { get; set; }                         // Amount of coins
    public decimal PriceAtTransaction { get; set; }            // Price per coin at execution
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;  // Time of transaction
}
```

Create **`Models/User.cs`** for simple login:
```csharp
namespace crypto_api.Models;

public class User
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}
```

### Step 1.4: Set up AppDbContext
Create a folder named `Data` inside `crypto-api`.

Create **`Data/AppDbContext.cs`**:
```csharp
using Microsoft.EntityFrameworkCore;
using crypto_api.Models;

namespace crypto_api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) {}

    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<Transaction> Transactions => Set<Transaction>();
    public DbSet<User> Users => Set<User>();
}
```

### Step 1.5: Configure Connection String
Open **`appsettings.json`** and add your SQL Server connection configuration:
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\mssqllocaldb;Database=CryptoPortfolioDb;Trusted_Connection=True;MultipleActiveResultSets=true"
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

### Step 1.6: Configure Middleware, CORS, and Services
Open **`Program.cs`** and replace its contents to register controllers, context, and CORS rules:
```csharp
using Microsoft.EntityFrameworkCore;
using crypto_api.Data;

var builder = WebApplication.CreateBuilder(args);

// Add API Controllers Support
builder.Services.AddControllers();

// Add Entity Framework Core DbContext linking to LocalDB SQL Server
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Configure CORS (Allows React frontend to make HTTP request calls to API)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp",
        policy => policy.WithOrigins("http://localhost:5173") // Default Vite dev port
                        .AllowAnyHeader()
                        .AllowAnyMethod());
});

var app = builder.Build();

// Enable Middleware
app.UseCors("AllowReactApp");
app.UseAuthorization();
app.MapControllers();

app.Run();
```

### Step 1.7: Create Portfolio and Auth Controllers
Create a folder named `Controllers` inside `crypto-api`.

Create **`Controllers/AuthController.cs`**:
```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using crypto_api.Data;
using crypto_api.Models;
using System.Threading.Tasks;

namespace crypto_api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;

    public AuthController(AppDbContext context)
    {
        _context = context;
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] User loginInfo)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Username == loginInfo.Username && u.Password == loginInfo.Password);

        if (user == null)
            return Unauthorized("Invalid username or password");

        return Ok(new { message = "Login successful", username = user.Username });
    }
}
```

Create **`Controllers/PortfolioController.cs`**:
```csharp
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using crypto_api.Data;
using crypto_api.Models;
using System.Threading.Tasks;

namespace crypto_api.Controllers;

[ApiController]
[Route("api/portfolio")]
public class PortfolioController : ControllerBase
{
    private readonly AppDbContext _context;

    public PortfolioController(AppDbContext context)
    {
        _context = context;
    }

    // Get current coin portfolio
    [HttpGet]
    public async Task<IActionResult> GetPortfolio()
    {
        var assets = await _context.Assets.ToListAsync();
        return Ok(assets);
    }

    // Book Buy or Sell Transaction
    [HttpPost("transaction")]
    public async Task<IActionResult> RecordTransaction([FromBody] Transaction transaction)
    {
        _context.Transactions.Add(transaction);

        var asset = await _context.Assets
            .FirstOrDefaultAsync(a => a.Symbol.ToUpper() == transaction.Symbol.ToUpper());

        if (asset == null)
        {
            asset = new Asset 
            { 
                Symbol = transaction.Symbol.ToUpper(), 
                Name = transaction.Symbol.ToUpper(),
                Balance = 0,
                AveragePurchasePrice = 0
            };
            _context.Assets.Add(asset);
        }

        if (transaction.Type.ToUpper() == "BUY")
        {
            decimal currentCost = asset.Balance * asset.AveragePurchasePrice;
            decimal transactionCost = transaction.Amount * transaction.PriceAtTransaction;
            
            asset.Balance += transaction.Amount;
            asset.AveragePurchasePrice = asset.Balance > 0 ? (currentCost + transactionCost) / asset.Balance : 0;
        }
        else if (transaction.Type.ToUpper() == "SELL")
        {
            if (asset.Balance < transaction.Amount)
                return BadRequest("Insufficient holdings to complete this sale.");

            asset.Balance -= transaction.Amount;
        }

        await _context.SaveChangesAsync();
        return Ok(new { message = "Transaction recorded successfully", asset });
    }
}
```

### Step 1.8: Generate Database and Seed Initial Admin Account
Run these commands in your CLI inside `crypto-api/` directory:
```powershell
# 1. Install dotnet-ef tools globally (if not already installed)
dotnet tool install --global dotnet-ef

# 2. Add the migration scripts
dotnet ef migrations add InitialSetup

# 3. Create the Database Schema
dotnet ef database update
```

*(Optional)* Run a quick script or insert a user into the `Users` database table directly so you have someone to sign in with:
```sql
-- Connect to (localdb)\mssqllocaldb, open Database CryptoPortfolioDb:
INSERT INTO Users (Username, Password) VALUES ('admin', '1234');
```

---

## ⚡ Phase 2: Build the React + TypeScript Frontend

### Step 2.1: Initialize React Project
Go back to the root `crypto-portfolio` folder and generate the frontend:
```powershell
cd ..
npm create vite@latest crypto-frontend -- --template react-ts
cd crypto-frontend
npm install
```

### Step 2.2: Install Routing & Axios dependencies
```powershell
npm install react-router-dom axios
```

### Step 2.3: Set up Axios Client configuration
Create a folder structure: `src/services/` and `src/pages/`.

Create **`src/services/api.ts`**:
```typescript
import axios from "axios";

const API = axios.create({
  // Make sure this matches the HTTP URL printed when running the backend project!
  baseURL: "http://localhost:5110/api", 
});

export default API;
```

### Step 2.4: Set up Application Navigation
Replace **`src/App.tsx`** with:
```tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
```

---

## 🎨 Phase 3: Layout & Page Design

### Step 3.1: Global Styles Sheet
Replace **`src/index.css`** with this modern dark-themed glassmorphism layout:
```css
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');

:root {
  --bg-primary: #090a10;
  --bg-secondary: #10121e;
  --bg-card: rgba(18, 20, 35, 0.5);
  --bg-card-hover: rgba(26, 29, 50, 0.7);
  --bg-input: rgba(255, 255, 255, 0.03);
  --bg-input-focus: rgba(255, 255, 255, 0.07);

  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --accent: #8b5cf6;
  --accent-dark: #6d28d9;
  
  --success: #10b981;
  --success-bg: rgba(16, 185, 129, 0.1);
  --danger: #ef4444;
  --danger-bg: rgba(239, 68, 68, 0.1);

  --border: rgba(255, 255, 255, 0.08);
  --border-focus: rgba(139, 92, 246, 0.4);
  
  --radius-md: 12px;
  --radius-lg: 18px;
  
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  color: var(--text-primary);
  background: var(--bg-primary);
}

body {
  margin: 0;
  min-height: 100vh;
}

.app-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 2rem;
}

.glass-card {
  background: var(--bg-card);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
  transition: all 0.3s ease;
}

.glass-card:hover {
  border-color: rgba(255, 255, 255, 0.12);
  background: var(--bg-card-hover);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  text-align: left;
}

.form-group label {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.input-field {
  padding: 0.8rem 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text-primary);
  font-size: 0.95rem;
  outline: none;
  transition: all 0.2s ease;
}

.input-field:focus {
  border-color: var(--border-focus);
  background: var(--bg-input-focus);
}

.btn {
  padding: 0.8rem 1.5rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%);
  color: white;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 0 20px rgba(139, 92, 246, 0.4);
}

.dashboard-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 3rem 1.5rem;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  border-bottom: 1px solid var(--border);
  padding-bottom: 1rem;
}

.grid-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2rem;
}

@media (min-width: 768px) {
  .grid-layout {
    grid-template-columns: 320px 1fr;
  }
}

.table-wrapper {
  overflow-x: auto;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
}

.custom-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.custom-table th, .custom-table td {
  padding: 1rem;
  border-bottom: 1px solid var(--border);
}

.custom-table th {
  background: rgba(255, 255, 255, 0.02);
  color: var(--text-secondary);
  font-size: 0.85rem;
  text-transform: uppercase;
}

.badge {
  padding: 0.2rem 0.6rem;
  border-radius: 20px;
  background: rgba(139, 92, 246, 0.15);
  color: #a78bfa;
  font-size: 0.8rem;
  font-weight: 600;
}
```

### Step 3.2: Login Page component
Create **`src/pages/Login.tsx`**:
```tsx
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await API.post("/auth/login", { username, password });
      localStorage.setItem("user", JSON.stringify(res.data));
      navigate("/dashboard");
    } catch {
      setError("Invalid username or password credentials");
    }
  };

  return (
    <div className="app-container">
      <div className="glass-card" style={{ padding: "2.5rem", width: "100%", maxWidth: "420px", textAlign: "center" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>Crypto Manager</h2>
        <p style={{ color: "var(--text-secondary)", marginBottom: "2rem" }}>Sign in to manage portfolio assets</p>
        
        {error && <div style={{ color: "var(--danger)", marginBottom: "1rem", fontSize: "0.9rem" }}>{error}</div>}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input className="input-field" type="text" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input className="input-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary" type="submit" style={{ width: "100%", marginTop: "1rem" }}>Login</button>
        </form>
      </div>
    </div>
  );
}
```

### Step 3.3: Dashboard Page component
Create **`src/pages/Dashboard.tsx`**:
```tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  const [symbol, setSymbol] = useState("");
  const [type, setType] = useState("BUY");
  const [amount, setAmount] = useState("");
  const [price, setPrice] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem("user")) {
      navigate("/");
    } else {
      loadPortfolio();
    }
  }, [navigate]);

  const loadPortfolio = async () => {
    try {
      const res = await API.get("/portfolio");
      setPortfolio(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await API.post("/portfolio/transaction", {
        symbol: symbol.toUpperCase(),
        type,
        amount: parseFloat(amount),
        priceAtTransaction: parseFloat(price),
      });
      setSymbol("");
      setAmount("");
      setPrice("");
      loadPortfolio();
    } catch (err) {
      alert("Error recording transaction");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/");
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <h1 style={{ margin: 0 }}>Portfolio Dashboard</h1>
          <p style={{ color: "var(--text-secondary)", margin: 0 }}>Track crypto investment performance</p>
        </div>
        <button onClick={handleLogout} className="btn" style={{ background: "rgba(255,255,255,0.05)" }}>Logout</button>
      </header>

      <div className="grid-layout">
        {/* Transaction Panel */}
        <aside className="glass-card" style={{ padding: "1.5rem" }}>
          <h3 style={{ marginBottom: "1.5rem" }}>Book Transaction</h3>
          <form onSubmit={handleTransaction}>
            <div className="form-group">
              <label>Asset Symbol</label>
              <input className="input-field" placeholder="e.g. BTC" value={symbol} onChange={(e) => setSymbol(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Transaction Type</label>
              <select className="input-field" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div className="form-group">
              <label>Amount</label>
              <input className="input-field" type="number" step="any" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Price ($)</label>
              <input className="input-field" type="number" step="any" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>Submit</button>
          </form>
        </aside>

        {/* Portfolio Table */}
        <main className="glass-card" style={{ padding: "1.5rem" }}>
          <h3 style={{ marginBottom: "1.5rem" }}>Holdings</h3>
          <div className="table-wrapper">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Balance</th>
                  <th>Avg Buy Price</th>
                  <th>Total Cost Basis</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", color: "var(--text-muted)" }}>No assets in portfolio yet.</td>
                  </tr>
                ) : (
                  portfolio.map((asset) => (
                    <tr key={asset.id}>
                      <td><span className="badge">{asset.symbol}</span></td>
                      <td>{asset.balance}</td>
                      <td>${asset.averagePurchasePrice.toFixed(2)}</td>
                      <td>${(asset.balance * asset.averagePurchasePrice).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </main>
      </div>
    </div>
  );
}
```

---

## 🚀 Phase 4: Launching Your Project

### 1. Launch the Backend API
Navigate to your `crypto-api` directory and run:
```powershell
dotnet run
```
Look at the logs for the localhost address (e.g. `http://localhost:5110` or `http://localhost:5000`). If it differs from `http://localhost:5110`, update the `baseURL` inside `crypto-frontend/src/services/api.ts`.

### 2. Launch the React Frontend
Open a new terminal window, navigate to your `crypto-frontend` directory and run:
```powershell
npm run dev
```
Open **`http://localhost:5173`** in your web browser. You're ready to test!
