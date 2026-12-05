# Signature de l'APK LY10

- Alias : `LY10` — RSA 4096, valide jusqu'au 27/11/2056.
- Empreinte SHA-256 (publique) : `CB:73:E0:E3:78:95:5E:18:7E:2B:7A:2C:4A:8E:47:DE:02:33:D1:97:0A:B9:DE:9A:D9:49:C6:32:B5:A9:18:C9`
- Le fichier `.keystore` et ses mots de passe ne sont **jamais** dans le dépôt (`*.keystore`, `*.jks` sont ignorés). Ne jamais régénérer la clé : une APK signée avec une autre clé ne peut plus remplacer l'installée.

## Construire l'APK signé

```sh
export LY10_KEYSTORE_PATH=/chemin/vers/ly10.keystore
export LY10_KEYSTORE_PASS='<mot de passe>'      # le même pour le magasin et la clé
node tools/build-ly10-apk.mjs --jdk <jdk> --build-tools <build-tools> --android-jar <android.jar>
# → build/ly10-downloads/LY10.apk (versionCode incrémenté automatiquement)
```

`--create-key` ne sert qu'à la toute première génération (dans `build/ly10-keys/`).
