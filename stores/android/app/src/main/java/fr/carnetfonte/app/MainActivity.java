package fr.carnetfonte.app;

import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        marquerPassage();
        super.onCreate(savedInstanceState);
    }

    // Premier lancement de cette app : si elle remplace l'ancienne app Android (qui gardait le Gymon dans Chrome),
    // on laisse un repère que la page lit pour aller chercher le Gymon dans Chrome, une seule fois.
    private void marquerPassage() {
        try {
            SharedPreferences p = getSharedPreferences("gymon", MODE_PRIVATE);
            if (p.getBoolean("lance", false)) return;
            p.edit().putBoolean("lance", true).apply();
            PackageInfo i = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (i.firstInstallTime == i.lastUpdateTime) return;   // installation neuve : rien à récupérer
            File d = new File(getFilesDir(), "gymon");
            if (!d.exists() && !d.mkdirs()) return;
            try (FileOutputStream o = new FileOutputStream(new File(d, "depuis-chrome.txt"))) { o.write("1".getBytes()); }
        } catch (Exception e) {
            // sans repère, le joueur garde « Tu avais déjà un Gymon ? »
        }
    }
}
