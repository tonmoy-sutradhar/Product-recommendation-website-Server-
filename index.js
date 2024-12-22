require("dotenv").config();
const express = require("express");
const cors = require("cors");
const app = express();
const port = process.env.PORT || 7000;

// Middleware
app.use(express.json());
app.use(cors());

// <--------------------------------------------MongoDB Connect ----------------------------------------------------->

const { MongoClient, ServerApiVersion } = require("mongodb");
const uri = `mongodb+srv://${process.env.MONGODB_USER}:${process.env.MONGODB_PASS}@cluster0.cjt8m.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    const recommendationCollection = client
      .db("Recommendation-queries")
      .collection("queries");

    // 1.-------------------------------------- Add the queries -------------------------------------------------
    app.post("/add-quires", async (req, res) => {
      const quires = req.body;
      const result = await recommendationCollection.insertOne(quires);
      res.send(result);
      console.log(quires);
    });

    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // await client.close();
  }
}
run().catch(console.dir);

// <-----------------------------------------MongoDB------------------------------------------------------->

// Port run ---->>
app.get("/", async (req, res) => {
  res.send("Product Recommendation System Server Running.");
});

app.listen(port, () => {
  console.log("port is running on port", port);
});
