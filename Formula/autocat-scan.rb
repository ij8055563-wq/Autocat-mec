class AutocatScan < Formula
  desc "Read-only Solana token scan and MCP server (DexScreener, RugCheck, Jupiter)"
  homepage "https://autocatsol.com/ai.html"
  url "https://github.com/ij8055563-wq/Autocat-mec/releases/download/v1.0.1/autocat-mcp-1.0.1.tar.gz"
  sha256 "01f2c4ab7e30c5e3694c0f9b7988e8f6a5506d51276c35a0db77ce85edb8adad"
  license "MIT"

  depends_on "node"

  def install
    libexec.install "index.js", "package.json", ".mcp.json", "README.md", "LICENSE", "bin", "lib", "data"

    node = Formula["node"].opt_bin/"node"
    (bin/"autocat-scan").write <<~EOS
      #!/bin/sh
      exec "#{node}" "#{opt_libexec}/bin/autocat-scan.js" "$@"
    EOS
    (bin/"autocat-mcp").write <<~EOS
      #!/bin/sh
      exec "#{node}" "#{opt_libexec}/index.js" "$@"
    EOS
    chmod 0755, bin/"autocat-scan"
    chmod 0755, bin/"autocat-mcp"
  end

  test do
    assert_match "autocat-scan #{version}", shell_output("#{bin}/autocat-scan --version")
    assert_match "autocat-mcp #{version}", shell_output("#{bin}/autocat-mcp --version")
    assert_match "scan_solana_token", shell_output("#{bin}/autocat-mcp --tools")
  end
end
