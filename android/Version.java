package br.app.figo;

final class Version {

  static boolean sound(String version) {
    if (version == null) return false;
    String[] parts = version.split("[^0-9]+");
    int[] min = { 2, 26, 48, 10 };
    for (int j = 0; j < min.length; j++) {
      if (j >= parts.length) return false;
      int n = Integer.parseInt(parts[j]);
      if (n != min[j]) return n > min[j];
    }
    return true;
  }
}
