# Souris réelle de Windows (SendInput-like via user32) pour les tests natifs.
# Usage : souris.ps1 -Action move -X 100 -Y 200 | down | up | click
param(
  [Parameter(Mandatory = $true)][string]$Action,
  [int]$X = 0,
  [int]$Y = 0
)

Add-Type -Namespace Natif -Name Souris -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
[DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.IntPtr dwExtraInfo);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
'@

# Coordonnées physiques (sans mise à l'échelle DPI) : comme celles de l'application.
[Natif.Souris]::SetProcessDPIAware() | Out-Null
$gauche_bas = 0x0002
$gauche_haut = 0x0004

switch ($Action) {
  'move'  { [Natif.Souris]::SetCursorPos($X, $Y) | Out-Null }
  'down'  { [Natif.Souris]::mouse_event($gauche_bas, 0, 0, 0, [IntPtr]::Zero) }
  'up'    { [Natif.Souris]::mouse_event($gauche_haut, 0, 0, 0, [IntPtr]::Zero) }
  'click' {
    [Natif.Souris]::mouse_event($gauche_bas, 0, 0, 0, [IntPtr]::Zero)
    [Natif.Souris]::mouse_event($gauche_haut, 0, 0, 0, [IntPtr]::Zero)
  }
  default { throw "action inconnue : $Action" }
}
