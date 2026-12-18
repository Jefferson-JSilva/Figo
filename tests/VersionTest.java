package br.app.figo;

class VersionTest {

  public static void main(String[] args) {
    for (String v : new String[] {
      "2.26.48.9",
      "2.26.47.90",
      "2.25.50.11",
      "2.26.48",
      null,
    })
      if (Version.sound(v)) throw new AssertionError(v);
    for (String v : new String[] {
      "2.26.48.10",
      "2.26.48.100",
      "2.27.1.0",
      "3.0.0.0",
      "2.26.48.11 beta",
    })
      if (!Version.sound(v)) throw new AssertionError(v);
    System.out.println("10 verificações de versão passaram.");
  }
}
