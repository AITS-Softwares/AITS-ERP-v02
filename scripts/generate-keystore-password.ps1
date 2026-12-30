param(
    [ValidateRange(16, 128)]
    [int]$Length = 24
)

# Use cryptographic randomness and reject out-of-range bytes to avoid bias.
$alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $password = New-Object System.Text.StringBuilder
    $bytes = New-Object byte[] 64
    $limit = 256 - (256 % $alphabet.Length)
    while ($password.Length -lt $Length) {
        $random.GetBytes($bytes)
        foreach ($byte in $bytes) {
            if ($byte -lt $limit) {
                [void]$password.Append($alphabet[$byte % $alphabet.Length])
                if ($password.Length -eq $Length) { break }
            }
        }
    }
    Write-Output $password.ToString()
} finally {
    $random.Dispose()
}
