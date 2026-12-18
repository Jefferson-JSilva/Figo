package br.app.figo;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import java.util.UUID;
import java.util.zip.*;
import org.json.*;

public class Main extends Activity {

  private WebView web;
  private ValueCallback<Uri[]> picker;
  private static final String ROOT = "https://appassets.androidplatform.net/";
  private File zip;
  private static final int PICK = 11,
    SAVE = 12,
    ADD = 13;

  public void onCreate(Bundle b) {
    super.onCreate(b);
    zip = new File(getCacheDir(), "figo.zip");
    web = new WebView(this);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(false);
    web.setWebViewClient(
      new WebViewClient() {
        public boolean shouldOverrideUrlLoading(
          WebView w,
          WebResourceRequest req
        ) {
          return true;
        }

        public WebResourceResponse shouldInterceptRequest(
          WebView w,
          WebResourceRequest req
        ) {
          String url = req.getUrl().toString();
          if (url.startsWith(ROOT)) {
            String name = url.substring(ROOT.length());
            if (name.matches("[a-z0-9.-]+") && !name.contains("..")) {
              String type = name.endsWith(".js")
                ? "application/javascript"
                : name.endsWith(".css")
                  ? "text/css"
                  : name.endsWith(".woff2")
                    ? "font/woff2"
                    : name.endsWith(".svg")
                      ? "image/svg+xml"
                      : "text/html";
              try {
                return new WebResourceResponse(
                  type,
                  null,
                  getAssets().open(name)
                );
              } catch (IOException ignored) {}
            }
          }
          return new WebResourceResponse(
            "text/plain",
            "utf-8",
            new ByteArrayInputStream(new byte[0])
          );
        }
      }
    );
    web.setWebChromeClient(
      new WebChromeClient() {
        public boolean onShowFileChooser(
          WebView view,
          ValueCallback<Uri[]> cb,
          FileChooserParams params
        ) {
          if (picker != null) picker.onReceiveValue(null);
          picker = cb;
          String[] types = params.getAcceptTypes();
          try {
            startActivityForResult(
              new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(types.length == 0 ? "*/*" : types[0]),
              PICK
            );
          } catch (Exception e) {
            picker = null;
            cb.onReceiveValue(null);
            note("Não foi possível abrir o seletor de arquivos.");
          }
          return true;
        }
      }
    );
    web.addJavascriptInterface(new Bridge(), "Android");
    setContentView(web);
    web.setOnApplyWindowInsetsListener((v, i) -> {
      v.setPadding(
        i.getSystemWindowInsetLeft(),
        i.getSystemWindowInsetTop(),
        i.getSystemWindowInsetRight(),
        i.getSystemWindowInsetBottom()
      );
      return i.consumeSystemWindowInsets();
    });
    web.loadUrl(ROOT + "index.html");
  }

  public void onBackPressed() {
    web.evaluateJavascript("window.back && window.back()", r -> {
      if (!"true".equals(r)) finish();
    });
  }

  void note(String msg) {
    runOnUiThread(() ->
      web.evaluateJavascript(
        "window.toast && window.toast(" + JSONObject.quote(msg) + ")",
        null
      )
    );
  }

  protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
    if (code == PICK && picker != null) {
      picker.onReceiveValue(
        uri != null && "content".equals(uri.getScheme())
          ? new Uri[] { uri }
          : null
      );
      picker = null;
    }
    if (code == ADD) note(
      result == RESULT_OK
        ? "Pacote adicionado."
        : data != null && data.hasExtra("validation_error")
          ? "WhatsApp recusou o pacote. Confira os arquivos, atualize o WhatsApp ou tente sem áudio."
          : "Inclusão não confirmada. Você pode exportar o ZIP."
    );
    if (code == SAVE) new Thread(() -> {
      try {
        if (uri == null) return;
        try (
          InputStream in = new FileInputStream(zip);
          OutputStream out = getContentResolver().openOutputStream(uri)
        ) {
          byte[] buf = new byte[65536];
          int len;
          while ((len = in.read(buf)) != -1) out.write(buf, 0, len);
        }
        note("ZIP salvo.");
      } catch (Exception e) {
        note("Falha ao salvar. Verifique o espaço disponível.");
      } finally {
        zip.delete();
      }
    }).start();
  }

  Intent target() {
    for (String pkg : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) {
      Intent intent = new Intent(
        "com.whatsapp.intent.action.ENABLE_STICKER_PACK"
      ).setPackage(pkg);
      if (intent.resolveActivity(getPackageManager()) != null) return intent;
    }
    return null;
  }

  final class Bridge {

    private JSONObject meta;
    private File folder;

    @JavascriptInterface
    public int support() {
      Intent i = target();
      if (i == null) return 0;
      try {
        String version = getPackageManager()
          .getPackageInfo(i.getPackage(), 0)
          .versionName;
        return Version.sound(version) ? 2 : 1;
      } catch (Exception e) {
        return 1;
      }
    }

    @JavascriptInterface
    public boolean begin(String json) {
      try {
        if (folder != null) Packs.clear(folder);
        meta = new JSONObject(json);
        JSONArray ids = meta.getJSONArray("ids");
        if (
          !meta.getString("id").matches(Packs.ID) ||
          ids.length() < 3 ||
          ids.length() > 30 ||
          meta.getString("name").length() > 128
        ) return false;
        for (int i = 0; i < ids.length(); i++) if (
          !ids.getString(i).matches(Packs.ID)
        ) return false;
        String version = UUID.randomUUID().toString();
        meta.put("version", version);
        folder = Packs.dir(Main.this, version);
        return folder.mkdir();
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public boolean write(String name, String data) {
      if (
        folder == null || !Packs.allowed(meta, name) || data.length() > 700000
      ) return false;
      try (
        FileOutputStream out = new FileOutputStream(new File(folder, name))
      ) {
        out.write(Base64.decode(data, Base64.DEFAULT));
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public void forget(String id) {
      JSONObject m = Packs.get(Main.this, id);
      if (
        m.has("version") && Packs.store(Main.this).edit().remove(id).commit()
      ) Packs.clear(Packs.dir(Main.this, m.optString("version")));
    }

    @JavascriptInterface
    public boolean install() {
      Intent i = target();
      if (i == null || folder == null) return false;
      String id = meta.optString("id");
      JSONObject old = Packs.get(Main.this, id);
      if (
        !Packs.store(Main.this).edit().putString(id, meta.toString()).commit()
      ) return false;
      folder = null;
      if (old.has("version")) Packs.clear(
        Packs.dir(Main.this, old.optString("version"))
      );
      i.putExtra("sticker_pack_id", id)
        .putExtra("sticker_pack_authority", Packs.AUTH)
        .putExtra("sticker_pack_name", meta.optString("name"));
      runOnUiThread(() -> {
        try {
          startActivityForResult(i, ADD);
        } catch (Exception e) {
          note("Importação indisponível. Atualize o WhatsApp ou salve o ZIP.");
        }
      });
      return true;
    }

    private ZipOutputStream archive;

    @JavascriptInterface
    public boolean startZip() {
      try {
        if (archive != null) archive.close();
        archive = new ZipOutputStream(new FileOutputStream(zip));
        archive.setLevel(0);
        return true;
      } catch (IOException e) {
        return false;
      }
    }

    @JavascriptInterface
    public boolean zipEntry(String name, String data) {
      if (!name.matches("(tray|[a-f0-9]{32})\\.(webp|opus)")) return false;
      try {
        archive.putNextEntry(new ZipEntry(name));
        archive.write(Base64.decode(data, Base64.DEFAULT));
        archive.closeEntry();
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public void save() {
      try {
        archive.close();
        archive = null;
        runOnUiThread(() -> {
          try {
            startActivityForResult(
              new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/zip")
                .putExtra(Intent.EXTRA_TITLE, "Figô.zip"),
              SAVE
            );
          } catch (Exception e) {
            note("Seletor de destino indisponível.");
          }
        });
      } catch (Exception e) {
        note("Falha ao gerar ZIP. Confira o espaço livre.");
      }
    }
  }
}
