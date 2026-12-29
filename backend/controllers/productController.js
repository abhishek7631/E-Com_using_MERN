const productModel = require("../models/productModel");
const categoryModel = require("../models/categoryModel");
const orderModel = require("../models/orderModel");
const fs = require("fs");
const slugify = require("slugify");
const braintree = require("braintree");

const dotenv = require("dotenv");

dotenv.config();

//payment gateway

var gateway = new braintree.BraintreeGateway({
  environment: braintree.Environment.Sandbox,
  merchantId: process.env.BRAINTREE_MERCHANT_ID,
  publicKey: process.env.BRAINTREE_PUBLIC_KEY,
  privateKey: process.env.BRAINTREE_PRIVATE_KEY,
});

exports.createProductController = async (req, res) => {
  try {
    const { name, slug, description, price, category, quantity, shipping } =
      req.fields;

    const { photo } = req.files;

    //validation

    switch (true) {
      case !name:
        return res.status(500).send({ error: "Name is Required" });
      case !description:
        return res.status(500).send({ error: "Description is Required" });
      case !price:
        return res.status(500).send({ error: "Price is Required" });
      case !category:
        return res.status(500).send({ error: "Category is Required" });
      case !quantity:
        return res.status(500).send({ error: "Quantity is Required" });
      case photo && photo.size > 1000000:
        return res
          .status(500)
          .send({ error: "Photo is Required and should be less then 1mb" });
    }

    const product = new productModel({
      ...req.fields,
      slug: slugify(name),
    });

    if (photo) {
      product.photo.data = fs.readFileSync(photo.path);
      product.photo.contentType = photo.type;
    }

    await product.save();

    res.status(200).send({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      error,
      message: "Error while create product",
    });
  }
};

//get all products

exports.getProductController = async (req, res) => {
  try {
    const product = await productModel
      .find({})
      .populate("category")
      .select("-photo")
      .limit(12)
      .sort({ createdAt: -1 });

    console.log("[db] get-products count=%d", product.length);
    res.status(200).send({
      success: true,
      countTotal: product.length,
      message: "All Products",
      product,
    });
  } catch (error) {
    console.log(error);
    res
      .status(500)
      .send({ success: false, message: "Error in getting products", error });
  }
};

//get single product

exports.getSingleProduct = async (req, res) => {
  try {
    const product = await productModel
      .findOne({ slug: req.params.slug })
      .select("-photo")
      .populate("category");
    res
      .status(200)
      .send({ success: true, message: "Single product Fetched", product });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error while getting single product",
      error,
    });
  }
};

exports.productPhotoController = async (req, res) => {
  try {
    const product = await productModel.findById(req.params.pid).select("photo");
    if (product?.photo?.data) {
      const contentType = product.photo.contentType || "image/jpeg";
      res.set("Content-Type", contentType);
      // Ensure a real Buffer for Lambda/API Gateway binary responses
      return res.status(200).send(Buffer.from(product.photo.data));
    }
    return res.status(404).send({
      success: false,
      message: "Photo not found",
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error while getting product photo",
      error,
    });
  }
};

//delete controller

exports.deleteProductController = async (req, res) => {
  try {
    await productModel.findByIdAndDelete(req.params.pid).select("-photo");
    res
      .status(200)
      .send({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error while delete product",
      error,
    });
  }
};

//update product

exports.updateProductController = async (req, res) => {
  try {
    const { name, slug, description, price, category, quantity, shipping } =
      req.fields;

    const { photo } = req.files;

    //validation

    switch (true) {
      case !name:
        return res.status(500).send({ error: "Name is Required" });
      case !description:
        return res.status(500).send({ error: "Description is Required" });
      case !price:
        return res.status(500).send({ error: "Price is Required" });
      case !category:
        return res.status(500).send({ error: "Category is Required" });
      case !quantity:
        return res.status(500).send({ error: "Quantity is Required" });
      case photo && photo.size > 1000000:
        return res
          .status(500)
          .send({ error: "Photo is Required and should be less then 1mb" });
    }

    const product = await productModel.findByIdAndUpdate(
      req.params.pid,
      { ...req.fields, slug: slugify(name) },
      { new: true }
    );

    if (photo) {
      product.photo.data = fs.readFileSync(photo.path);
      product.photo.contentType = photo.type;
    }

    await product.save();

    res.status(200).send({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error while update product",
      error,
    });
  }
};

//filters controller

exports.productFilterController = async (req, res) => {
  try {
    const checked = Array.isArray(req.body?.checked) ? req.body.checked : [];
    const radio = Array.isArray(req.body?.radio) ? req.body.radio : [];

    console.log("[product-filters] checked=%j radio=%j", checked, radio);

    let args = {};
    if (checked.length > 0) args.category = { $in: checked };
    if (radio.length === 2) args.price = { $gte: radio[0], $lte: radio[1] };

    const products = await productModel.find(args).select("-photo");
    console.log("[db] product-filters count=%d", products.length);
    res.status(200).send({ success: true, products });
  } catch (error) {
    console.error("[product-filters] error:", error);
    res.status(400).send({
      success: false,
      message: "Error while filtering products",
      error: error.message,
    });
  }
};

//product-count

exports.productCountController = async (req, res) => {
  try {
    const total = await productModel.find({}).estimatedDocumentCount();
    console.log("[db] product-count total=%d", total);
    res.status(200).send({ success: true, total });
  } catch (error) {
    console.log(error);
    res
      .status(400)
      .send({ message: "Error in product count", success: false, error });
  }
};

//product list base on page

exports.productListController = async (req, res) => {
  try {
    const perPage = 8;

    const page = req.params.page ? req.params.page : 1;
    const products = await productModel
      .find({})
      .select("-photo")
      .skip((page - 1) * perPage)
      .limit(perPage)
      .sort({ createdAt: -1 });
    console.log("[db] product-list page=%s count=%d", page, products.length);
    res.status(200).send({ success: true, products });
  } catch (error) {
    console.log(error);
    res
      .status(400)
      .send({ success: false, message: "Error in per page", error });
  }
};

//product search

exports.productSearchController = async (req, res) => {
  try {
    const { keyword } = req.params;
    const result = await productModel
      .find({
        $or: [
          { name: { $regex: keyword, $options: "i" } },
          { description: { $regex: keyword, $options: "i" } },
        ],
      })
      .select("-photo");

    console.log("[db] product-search keyword=%s count=%d", keyword, result.length);
    res.json(result);
  } catch (error) {
    console.log(error);
    res
      .status(400)
      .send({ success: false, message: "Error in product search API", error });
  }
};

//similar product

exports.relatedProductController = async (req, res) => {
  try {
    const { pid, cid } = req.params;

    const products = await productModel
      .find({
        category: cid,
        _id: { $ne: pid },
      })
      .select("-photo")
      .limit(3)
      .populate("category");

    console.log("[db] related-products count=%d", products.length);
    res.status(200).send({ success: true, products });
  } catch (error) {
    console.log(error);
    res.status(400).send({
      success: false,
      message: "Error while getting related product",
      error,
    });
  }
};

//get product by category

exports.productCategoryController = async (req, res) => {
  try {
    const slug = req.params.slug;
    console.log("[product-category] slug=%s", slug);

    const category = await categoryModel.findOne({ slug });
    if (!category) {
      console.warn("[product-category] category not found for slug=%s", slug);
      return res.status(404).send({
        success: false,
        message: "Category not found",
        products: [],
        category: null,
      });
    }

    const products = await productModel
      .find({ category: category._id })
      .select("-photo")
      .populate("category");

    console.log(
      "[db] product-category slug=%s count=%d",
      slug,
      products.length
    );
    res.status(200).send({ success: true, category, products });
  } catch (error) {
    console.error("[product-category] error:", error);
    res.status(400).send({
      success: false,
      error: error.message,
      message: "Error while getting products",
    });
  }
};

//payment gateway controller
//token

exports.braintreeTokenController = async (req, res) => {
  try {
    gateway.clientToken.generate({}, function (err, response) {
      if (err) {
        res.status(500).send(err);
      } else {
        res.send(response);
      }
    });
  } catch (error) {
    console.log(error);
  }
};

//payment

exports.braintreePaymentController = async (req, res) => {
  try {
    const { cart, nonce } = req.body;
    let total = 0;

    cart.map((i) => {
      total += i.price;
    });

    let newTransaction = gateway.transaction.sale(
      {
        amount: total,
        paymentMethodNonce: nonce,
        options: {
          submitForSettlement: true,
        },
      },
      function (error, result) {
        if (result) {
          const order = new orderModel({
            products: cart,
            payment: result,
            buyer: req.user._id,
          }).save();
          res.json({ ok: true });
        } else {
          res.status(500).send(error);
        }
      }
    );
  } catch (error) {
    console.log(err);
  }
};
