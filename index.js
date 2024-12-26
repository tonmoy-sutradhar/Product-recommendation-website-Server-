require("dotenv").config();
const express = require("express");
const cors = require("cors");
const app = express();
const port = process.env.PORT || 7000;
var jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

// Middleware
const corsOptions = {
  origin: [
    "http://localhost:5173",
    "https://product-recommendation-s-a2da4.web.app",
    "https://product-recommendation-s-a2da4.firebaseapp.com",
  ],
  credentials: true,
  optionalSuccessStatus: 200,
};
app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

// <--------------------------------------------MongoDB Connect ----------------------------------------------------->

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const uri = `mongodb+srv://${process.env.MONGODB_USER}:${process.env.MONGODB_PASS}@cluster0.cjt8m.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// ----------------------------------------Verify Token-----------------------------------------------------
const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).send({ message: "Unauthorize Access." });
  jwt.verify(token, process.env.SECRETE_KEY, (err, decoded) => {
    if (err) {
      return res.status(401).send({ message: "Unauthorize Access." });
    }

    // ekhane user ta new create , age theke chilo na
    req.user = decoded;
  });
  // console.log(token);

  next();
};

async function run() {
  try {
    // await client.connect();
    const quiresCollection = client
      .db("Recommendation-queries")
      .collection("queries");
    const recommendedCollection = client
      .db("Recommendation-queries")
      .collection("recommended");

    //------------------------------------------JsonWebToken------------------------------------------------

    //------------------------------------------Create Token------------------------------------------------
    app.post("/jwt", async (req, res) => {
      const email = req.body;

      const token = jwt.sign(email, process.env.SECRETE_KEY, {
        expiresIn: "10h",
      });
      res
        .cookie("token", token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
        })
        .status(200)
        .send({ success: true });
      // console.log(token);
    });

    //-----------------------------------Logout (Clear cookie from browser)-----------------------------------
    app.get("/logout", async (req, res) => {
      res.clearCookie("token", {
        maxAge: 0,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
      });
    });

    //------------------------------------------JsonWebToken(Finish)------------------------------------------------

    // 1.-------------------------------------- Add the queries -------------------------------------------------
    app.post("/add-quires", async (req, res) => {
      const quires = req.body;
      const result = await quiresCollection.insertOne(quires);
      res.send(result);
      // console.log(quires);
    });

    // ---------------------------------------Find All Quires in DB--------------------------------------------------
    app.get("/all-quires", async (req, res) => {
      const search = req.query.search || "";
      let query = {
        productName: {
          $regex: search,
          $options: "i",
        },
      };
      const result = await quiresCollection.find(query).toArray();
      res.send(result);
    });

    // -----------------------------------------Find Specific quires by ID -----------------------------------------------
    app.get("/all-quires/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await quiresCollection.findOne(query);
      res.send(result);
    });

    // --------------------------------------Get the Quires Who Add the Quires (By Email)------------------------------------
    app.get("/my-quires/:email", async (req, res) => {
      const email = req.params.email;
      // "recommendInfo.recommendEmail":
      const query = { "recommendInfo.recommendEmail": email };
      const result = await quiresCollection.find(query).toArray();
      res.send(result);
    });

    // ----------------------------------Update the Quires by specific ID using (PUT method)-----------------------------------
    app.put("/all-quires/:id", async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const options = { upsert: true };
      const update = req.body;
      const quiresUpdate = {
        $set: {
          productName: update.productName,
          productBrand: update.productBrand,
          productImgUrl: update.productImgUrl,
          queryTitle: update.queryTitle,
          boycottReason: update.boycottReason,
        },
      };
      const result = await quiresCollection.updateOne(
        filter,
        quiresUpdate,
        options
      );
      res.send(result);
    });

    // -----------------------------------------Delete a Quires using DELETE Method-----------------------------------
    app.delete("/quires-delete/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await quiresCollection.deleteOne(query);
      res.send(result);
    });

    // ##############################################--(Recommended Section)--###############################################

    // --------------------------------------------GET All Recommended-----------------------------------------------------
    app.get("/all-recommended", async (req, res) => {
      const result = await recommendedCollection.find().toArray();
      res.send(result);
    });

    // --------------------------------------------GET Specific Recommended by Email-----------------------------------------------------
    app.get("/all-recommended/:email", async (req, res) => {
      const email = req.params.email;
      if (!email) {
        return res.status(400).send({ error: "Email is required" });
      }
      const query = { email };
      const result = await recommendedCollection.find(query).toArray();
      res.send(result);
    });

    // --------------------------------------------Add Recommended by Recommender -----------------------------------------
    app.post("/add-recommended", async (req, res) => {
      const data = req.body;

      // if a user already recommend in this Query ----->>
      const query = { email: data.email, queryId: data.queryId };
      const alreadyExist = await recommendedCollection.findOne(query);
      if (alreadyExist) {
        return res.status(400).send("You have already recommend on this query");
      }

      const result = await recommendedCollection.insertOne(data);

      // Increase recommend count in  RecommendCollection
      const filter = { _id: new ObjectId(data.queryId) };
      const update = {
        $inc: { recommendationCount: 1 },
      };
      const updateRecommendCount = await quiresCollection.updateOne(
        filter,
        update
      );
      res.send(result);
    });

    // ------------------------------------------Delete Recommend by id---------------------------------------------------
    app.delete("/recommend-delete/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await recommendedCollection.deleteOne(query);
      res.send(result);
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
