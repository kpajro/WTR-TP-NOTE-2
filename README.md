# Appli Sondages en direct

Dépôt Git : **https://github.com/kpajro/WTR-TP-NOTE-2**

## Lancement

```bash
docker compose up --build -d
```

- Page participant : http://localhost:3000
- Page animateur : http://localhost:3000/admin.html
- Serveur socket.io : http://localhost:4000

Le token animateur est lu dans la variable d'environnement `ADMIN_TOKEN`
**Token de test : `animateur-secret`** (valeur par défaut si aucun `.env` existe)