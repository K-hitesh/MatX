import React from 'react';
import { useWishlist, WishlistItem } from '../context/WishlistContext';

const WishlistButton = ({ product }: { product: WishlistItem }) => {
  const { wishlistItems, addToWishlist, removeFromWishlist } = useWishlist();

  const isInWishlist = wishlistItems.some(item => item.productId === product.productId);

  const handleClick = () => {
    if (isInWishlist) {
      removeFromWishlist(product.productId);
    } else {
      addToWishlist(product);
    }
  };

  return (
    <button
      onClick={handleClick}
      className={`px-4 py-2 rounded ${
        isInWishlist ? 'bg-red-600 text-white' : 'bg-gray-300 text-black'
      }`}
    >
      {isInWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
    </button>
  );
};

export default WishlistButton;
