# Makes the practice database again from nothing. It only touches its own instance, "TazaPractice",
# and the database "shop_practice" in it. It never touches MySQL or the live shop.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$server = '(localdb)\TazaPractice'
if ((sqllocaldb info) -notcontains 'TazaPractice') { sqllocaldb create TazaPractice | Out-Null }
sqllocaldb start TazaPractice | Out-Null

function Invoke-Sql([string]$database, [string[]]$more) {
    sqlcmd -S $server -d $database -I -b -f 65001 -W -s '|' @more
    if ($LASTEXITCODE -ne 0) { throw "SQL Server refused: $more" }
}
Invoke-Sql master @('-Q', @'
IF DB_ID('shop_practice') IS NOT NULL
BEGIN
    ALTER DATABASE shop_practice SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE shop_practice;
END;
CREATE DATABASE shop_practice COLLATE Latin1_General_100_CI_AS_SC_UTF8;
'@)
foreach ($file in '01_tables.sql', '02_sample_data.sql', '03_same_queries.sql') {
    Write-Output "--- $file"
    Invoke-Sql shop_practice @('-i', (Join-Path $PSScriptRoot $file))
}
Write-Output 'Ready. Server name for SSMS or VS Code: (localdb)\TazaPractice   Database: shop_practice'
