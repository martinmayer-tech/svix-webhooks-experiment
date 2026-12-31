// A sample webhook receiver for Java 17 or later. It needs no package.
// Start it: WEBHOOK_SECRET=whsec_... java Receiver.java
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public class Receiver {
    static final String PATH = "/webhooks";
    static final int MAX_BODY_BYTES = 256 * 1024;
    static final int MAX_AGE_SECONDS = 5 * 60;
    static final Pattern TYPE = Pattern.compile("\"type\"\\s*:\\s*\"([a-z.-]+)\"");

    // A restart forgets these ids. Keep them in your database before you go live.
    static final Set<String> seen = new HashSet<>();
    static byte[] key;

    public static void main(String[] args) throws IOException {
        try {
            String secret = System.getenv().getOrDefault("WEBHOOK_SECRET", "");
            key = Base64.getDecoder().decode(secret.startsWith("whsec_") ? secret.substring(6) : "?");
            if (key.length == 0) throw new IllegalArgumentException();
        } catch (IllegalArgumentException error) {
            System.err.println("Set WEBHOOK_SECRET to the signing secret of your endpoint. It starts with whsec_.");
            System.exit(1);
        }
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "3000"));
        // Seconds. A caller that sends nothing must not hold a thread.
        System.setProperty("sun.net.httpserver.maxReqTime", "10");
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/", exchange -> {
            int status;
            try {
                status = answer(exchange);
            } catch (Exception error) {
                // Svix sends the event again after any answer outside 200 to 299.
                error.printStackTrace();
                status = 500;
            }
            exchange.sendResponseHeaders(status, -1);
            exchange.close();
        });
        server.setExecutor(Executors.newCachedThreadPool());
        server.start();
        System.out.println("Waiting for webhooks on http://127.0.0.1:" + port + PATH);
    }

    static int answer(HttpExchange exchange) throws IOException, GeneralSecurityException {
        if (!exchange.getRequestMethod().equals("POST") || !exchange.getRequestURI().toString().equals(PATH)) return 404;
        byte[] body = exchange.getRequestBody().readNBytes(MAX_BODY_BYTES + 1);
        if (body.length > MAX_BODY_BYTES) return 413;
        String problem = problemWith(exchange.getRequestHeaders(), body);
        if (problem != null) {
            System.out.println("Refused. " + problem);
            return 401;
        }
        String id = exchange.getRequestHeaders().getFirst("svix-id");
        // One delivery at a time, so a repeat waits until the first one ends.
        synchronized (seen) {
            if (seen.contains(id)) {
                System.out.println("A repeat, so there is nothing to do: " + id);
                return 204;
            }
            handle(new String(body, StandardCharsets.UTF_8), id);
            seen.add(id);
        }
        return 204;
    }

    /** Returns the reason to refuse a delivery, or null when the signature is right. */
    static String problemWith(Headers headers, byte[] body) throws GeneralSecurityException {
        String id = headers.getFirst("svix-id");
        String time = headers.getFirst("svix-timestamp");
        String signatures = headers.getFirst("svix-signature");
        if (id == null || id.isEmpty() || time == null || signatures == null) return "A svix header is missing.";
        long now = System.currentTimeMillis() / 1000;
        if (!time.matches("[0-9]{1,12}") || Math.abs(now - Long.parseLong(time)) > MAX_AGE_SECONDS) {
            return "The time is over 5 minutes away from the clock of this computer.";
        }
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        // Sign the bytes as they came. A body that a JSON parser wrote again can differ.
        mac.update((id + "." + time + ".").getBytes(StandardCharsets.UTF_8));
        byte[] expected = ("v1," + Base64.getEncoder().encodeToString(mac.doFinal(body))).getBytes(StandardCharsets.UTF_8);
        // The header holds two signatures for a day after you rotate the secret. One right signature is enough.
        for (String entry : signatures.split(" ")) {
            if (MessageDigest.isEqual(entry.getBytes(StandardCharsets.UTF_8), expected)) return null;
        }
        return "The signature is wrong. Check WEBHOOK_SECRET.";
    }

    /** Put your own work here. Keep it short, or put the event on a queue. Svix waits 30 seconds. */
    static void handle(String body, String id) {
        // Java has no JSON parser of its own. Use the one of your project to read the event.
        var type = TYPE.matcher(body);
        System.out.println("The signature is right: " + (type.find() ? type.group(1) : "unknown type") + " " + id);
    }
}
