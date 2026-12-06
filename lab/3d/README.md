# 3D-labbet

Fristående testmiljö för att visa övningar med en 3D-gubbe. Inte kopplad till appen.

    npm run lab3d   # bygger lab/3d/dist/index.html, öppna filen i webbläsaren

- `rig.ts` bygger gubben av leder (three.js) och ställer den på golvet.
- `moves.ts` innehåller övningarna. En övning = några nyckelposer med ledvinklar i grader,
  kopplad till övningsbanken via `slug`. Motorn sköter golvkontakt, platta fötter och mjuka övergångar.
- Fliken Video/Bild provar idén med egen media per övning (filen stannar i webbläsaren).
