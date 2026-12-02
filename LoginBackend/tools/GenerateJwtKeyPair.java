import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.Base64;

public class GenerateJwtKeyPair {

    public static void main(String[] args) throws Exception {
        Path privateKeyPath = Path.of("jwt-private.pem");
        Path publicKeyPath = Path.of("jwt-public.pem");
        if (Files.exists(privateKeyPath) || Files.exists(publicKeyPath)) {
            throw new IllegalStateException("JWT key files already exist; refusing to overwrite them");
        }

        KeyPairGenerator keyPairGenerator = KeyPairGenerator.getInstance("RSA");
        keyPairGenerator.initialize(3072);
        KeyPair keyPair = keyPairGenerator.generateKeyPair();

        Files.writeString(privateKeyPath, toPem("PRIVATE KEY", keyPair.getPrivate().getEncoded()),
                StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        Files.writeString(publicKeyPath, toPem("PUBLIC KEY", keyPair.getPublic().getEncoded()),
                StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);

        System.out.println("JWT RSA key pair created.");
        System.out.println("Keep jwt-private.pem secret and share jwt-public.pem with clients.");
    }

    private static String toPem(String type, byte[] encodedKey) {
        String body = Base64.getMimeEncoder(64, new byte[]{'\n'}).encodeToString(encodedKey);
        return "-----BEGIN " + type + "-----\n" + body + "\n-----END " + type + "-----\n";
    }
}