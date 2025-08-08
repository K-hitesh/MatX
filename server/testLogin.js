// D:\Building Materials\project\server\testLogin.js

async function testLogin() {
    // --- REPLACE THESE WITH YOUR ACTUAL ADMIN CREDENTIALS ---
    // You MUST change 'admin@example.com' and 'testpassword'
    // to the exact email and password you created in your MongoDB database.
    const email = "admin@example.com"; // <-- REPLACE THIS WITH YOUR ADMIN EMAIL
    const password = "testpassword"; // <-- REPLACE THIS WITH YOUR ADMIN PASSWORD
    // ----------------------------------------------------

    console.log(`\n--- Initiating Direct Backend Login Test ---`);
    console.log(`Attempting login for email: ${email} to http://localhost:7000/api/auth/login`);

    try {
        const response = await fetch('http://localhost:7000/api/auth/login', { // Ensure port 7000 is correct for your backend
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json(); // Attempt to parse response body as JSON

        console.log("\n--- Direct Test Response (from Node.js script) ---");
        console.log("Status:", response.status);
        console.log("Status Text:", response.statusText);
        console.log("Headers:", Object.fromEntries(response.headers.entries())); // Convert Headers object to plain object
        console.log("Body:", data);
        console.log("--------------------------------------------------");
        return { status: response.status, body: data };
    } catch (error) {
        console.error("\n--- Direct Test Fetch Error (from Node.js script) ---");
        console.error("Error connecting or processing request:", error);
        console.error("-----------------------------------------------------");
        return { status: 0, body: { message: "Network/Fetch error" } };
    }
}

testLogin(); // Execute the function