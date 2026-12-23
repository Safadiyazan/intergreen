# Intergreen

Client-side static tool: load a DXF (or draw on the grid), mark each approach stop line and exit, and download the intergreen matrix (CSV). Turning paths are auto-generated curves; intergreen = max over all conflict points, using the AutoIG formula:

`t = max(T2fast, T2slow) - L3/Ve`, `T2 = 1 + (-S + sqrt(S^2 + 2aL))/a`, `L = S^2/(2*3.5) + L2 + l`, `a = 1.5 - 1.5*S/80`.

Live: https://safadiyazan.github.io/intergreen/
