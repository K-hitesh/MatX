import React from 'react';
import { useCart, CartItem } from '../context/CartContext';

const AddToCartButton = ({ product }: { product: CartItem }) => {
  const { addToCart } = useCart();

  const handleAdd = () => {
    addToCart({ ...product, quantity: 1 });
  };

  return (
    <button
      onClick={handleAdd}
      className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
    >
      Add to Cart
    </button>
  );
};

export default AddToCartButton;
