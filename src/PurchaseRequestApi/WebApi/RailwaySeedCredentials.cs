using Application.BusinessLogic.AccountLogic;
using Infrastructure.Database;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace WebApi;

internal static class RailwaySeedCredentials
{
    private static readonly Guid AdminId = Guid.Parse("dddddddd-3333-3333-3333-333333333333");
    private static readonly Dictionary<Guid, string> DemoDefaults = new()
    {
        [Guid.Parse("aaaaaaaa-3333-3333-3333-333333333333")] = "hashed_password_1",
        [Guid.Parse("bbbbbbbb-3333-3333-3333-333333333333")] = "hashed_password_2",
        [Guid.Parse("cccccccc-3333-3333-3333-333333333333")] = "hashed_password_3"
    };

    internal static async Task ApplyAsync(AppDbContext db, string? adminPassword)
    {
        if (string.IsNullOrWhiteSpace(adminPassword) || adminPassword.Length < 20 ||
            adminPassword.StartsWith("hashed_password_", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Set DEPLOY_ADMIN_PASSWORD to a unique password of at least 20 characters.");
        }

        // Match migration seed IDs so accounts created by users are unaffected.
        var seedIds = DemoDefaults.Keys.Append(AdminId).ToArray();
        var accounts = await db.Accounts.Where(account => seedIds.Contains(account.Id)).ToListAsync();
        var admin = accounts.SingleOrDefault(account => account.Id == AdminId)
            ?? throw new InvalidOperationException("The seeded administrator account is missing.");

        if (!PasswordHash.Verify(admin.Password, adminPassword, out var needsRehash) || needsRehash)
        {
            admin.Password = PasswordHash.Create(adminPassword);
        }

        foreach (var account in accounts)
        {
            if (DemoDefaults.TryGetValue(account.Id, out var originalPassword) &&
                PasswordHash.Verify(account.Password, originalPassword, out _))
            {
                account.Password = PasswordHash.Create(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
            }
        }

        await db.SaveChangesAsync();
    }
}
