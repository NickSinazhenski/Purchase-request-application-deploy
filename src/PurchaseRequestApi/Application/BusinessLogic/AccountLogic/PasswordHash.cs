using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Application.BusinessLogic.AccountLogic;

/// <summary>
/// Creates and verifies versioned PBKDF2 password hashes. Plain-text values are
/// accepted only as a one-time migration path for accounts created before hashing
/// was introduced; a successful legacy login must immediately replace the value.
/// </summary>
public static class PasswordHash
{
    private const string Algorithm = "pbkdf2-sha256";
    private const int Iterations = 600_000;
    private const int SaltSize = 16;
    private const int HashSize = 32;
    private const int MinimumAcceptedIterations = 100_000;
    private const int MaximumAcceptedIterations = 1_000_000;

    public static string Create(string password)
    {
        ArgumentNullException.ThrowIfNull(password);

        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(
            password,
            salt,
            Iterations,
            HashAlgorithmName.SHA256,
            HashSize);

        return string.Join('$',
            Algorithm,
            Iterations.ToString(CultureInfo.InvariantCulture),
            Convert.ToBase64String(salt),
            Convert.ToBase64String(hash));
    }

    public static bool Verify(string storedValue, string password, out bool needsRehash)
    {
        ArgumentNullException.ThrowIfNull(storedValue);
        ArgumentNullException.ThrowIfNull(password);
        needsRehash = false;

        if (!storedValue.StartsWith(Algorithm + "$", StringComparison.Ordinal))
        {
            var legacyMatches = CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(storedValue),
                Encoding.UTF8.GetBytes(password));
            needsRehash = legacyMatches;
            return legacyMatches;
        }

        var parts = storedValue.Split('$');
        if (parts.Length != 4 ||
            !int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var iterations) ||
            iterations < MinimumAcceptedIterations ||
            iterations > MaximumAcceptedIterations)
        {
            return false;
        }

        try
        {
            var salt = Convert.FromBase64String(parts[2]);
            var expectedHash = Convert.FromBase64String(parts[3]);
            if (salt.Length != SaltSize || expectedHash.Length != HashSize)
            {
                return false;
            }

            var actualHash = Rfc2898DeriveBytes.Pbkdf2(
                password,
                salt,
                iterations,
                HashAlgorithmName.SHA256,
                expectedHash.Length);

            needsRehash = iterations < Iterations;
            return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
