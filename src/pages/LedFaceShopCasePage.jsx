import React from 'react';
import { LedFaceShopCaseContent } from '../components/LedFaceShopCaseContent';

/**
 * LED FaceShop — прямой маршрут #/led-faceshop.
 * Тот же кейс, что и во всплывающем окне из «Сегодня в меню».
 */
export function LedFaceShopCasePage() {
  return (
    <div className="subpage lfs-page">
      <LedFaceShopCaseContent />
    </div>
  );
}
