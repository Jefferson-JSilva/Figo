package br.app.figo;

import android.content.*;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;
import java.util.*;
import org.json.*;

public final class Packs extends ContentProvider {

  static final String AUTH = "br.app.figo.stickers";
  static final String ID = "[a-f0-9]{32}";

  static SharedPreferences store(Context c) {
    return c.getSharedPreferences("exports", 0);
  }

  static File dir(Context c, String version) {
    return new File(c.getFilesDir(), "pack-" + version);
  }

  static void clear(File folder) {
    File[] children = folder.listFiles();
    if (children != null) for (File f : children) f.delete();
    folder.delete();
  }

  static JSONObject get(Context c, String id) {
    try {
      return new JSONObject(store(c).getString(id, "{}"));
    } catch (Exception ex) {
      return new JSONObject();
    }
  }

  static boolean allowed(JSONObject meta, String name) {
    if (name.equals("tray.webp")) return meta.has("version");
    if (!name.matches(ID + "\\.(webp|opus)")) return false;
    JSONArray ids = meta.optJSONArray("ids");
    if (ids != null) for (int i = 0; i < ids.length(); i++) if (
      name.startsWith(ids.optString(i) + ".")
    ) return true;
    return false;
  }

  public boolean onCreate() {
    return true;
  }

  public String getType(Uri uri) {
    List<String> p = uri.getPathSegments();
    if (p.isEmpty()) return null;
    if (p.get(0).equals("stickers_asset")) return uri
      .toString()
      .endsWith(".opus")
      ? "audio/ogg"
      : "image/webp";
    return (
      "vnd.android.cursor." +
      (p.size() == 2 && p.get(0).equals("metadata") ? "item" : "dir") +
      "/vnd." +
      AUTH +
      "." +
      p.get(0)
    );
  }

  public MatrixCursor query(
    Uri uri,
    String[] proj,
    String where,
    String[] args,
    String order
  ) {
    List<String> p = uri.getPathSegments();
    Context c = getContext();
    if (p.size() == 2 && p.get(0).equals("stickers")) {
      MatrixCursor rows = new MatrixCursor(new String[] {
        "sticker_file_name",
        "sticker_emoji",
        "sticker_accessibility_text",
        "sticker_sound_file_name",
      });
      JSONObject m = get(c, p.get(1));
      JSONArray ids = m.optJSONArray("ids");
      if (ids != null) for (int i = 0; i < ids.length(); i++) {
        String key = ids.optString(i),
          audio = key + ".opus";
        rows.addRow(new Object[] {
          key + ".webp",
          m.optJSONArray("emojis").optString(i, "🙂"),
          null,
          new File(dir(c, m.optString("version")), audio).isFile()
            ? audio
            : null,
        });
      }
      return rows;
    }
    if (
      p.isEmpty() || !p.get(0).equals("metadata") || p.size() > 2
    ) return null;
    MatrixCursor rows = new MatrixCursor(new String[] {
      "sticker_pack_identifier",
      "sticker_pack_name",
      "sticker_pack_publisher",
      "sticker_pack_icon",
      "android_play_store_link",
      "ios_app_store_link",
      "sticker_pack_publisher_email",
      "sticker_pack_publisher_website",
      "sticker_pack_privacy_policy_website",
      "sticker_pack_license_agreement_website",
      "image_data_version",
      "whatsapp_will_not_cache_stickers",
      "animated_sticker_pack",
    });
    for (String id : store(c).getAll().keySet()) {
      if (p.size() == 2 && !id.equals(p.get(1))) continue;
      JSONObject m = get(c, id);
      if (m.has("version")) rows.addRow(new Object[] {
        id,
        m.optString("name"),
        "Figô",
        "tray.webp",
        "",
        "",
        "",
        "",
        "",
        "",
        m.optString("version"),
        0,
        m.optBoolean("moving") ? 1 : 0,
      });
    }
    return rows;
  }

  public android.content.res.AssetFileDescriptor openAssetFile(
    Uri uri,
    String mode
  ) throws FileNotFoundException {
    ParcelFileDescriptor fd = openFile(uri, mode);
    return new android.content.res.AssetFileDescriptor(fd, 0, fd.getStatSize());
  }

  public ParcelFileDescriptor openFile(
    Uri uri,
    String mode
  ) throws FileNotFoundException {
    List<String> p = uri.getPathSegments();
    if (
      p.size() != 3 || !p.get(0).equals("stickers_asset") || !mode.equals("r")
    ) throw new FileNotFoundException();
    JSONObject m = get(getContext(), p.get(1));
    if (!allowed(m, p.get(2))) throw new FileNotFoundException();
    return ParcelFileDescriptor.open(
      new File(dir(getContext(), m.optString("version")), p.get(2)),
      ParcelFileDescriptor.MODE_READ_ONLY
    );
  }

  public int delete(Uri u, String w, String[] a) {
    throw new UnsupportedOperationException();
  }

  public Uri insert(Uri u, ContentValues v) {
    throw new UnsupportedOperationException();
  }

  public int update(Uri u, ContentValues v, String w, String[] a) {
    throw new UnsupportedOperationException();
  }
}
