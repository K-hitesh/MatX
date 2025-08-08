import React from 'react';

const steps = ['Ordered', 'Shipped', 'Out for Delivery', 'Delivered'];

const OrderStatus = ({ currentStep = 1 }: { currentStep: number }) => {
  return (
    <div className="flex justify-between mt-6">
      {steps.map((step, index) => (
        <div key={index} className="text-center w-full">
          <div
            className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center text-white ${
              index <= currentStep ? 'bg-green-600' : 'bg-gray-300'
            }`}
          >
            {index + 1}
          </div>
          <p className="text-sm mt-2">{step}</p>
        </div>
      ))}
    </div>
  );
};

export default OrderStatus;
