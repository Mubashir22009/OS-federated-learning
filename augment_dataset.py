"""
Data Augmentation Script for CKD FL Training Dataset
Generates 3 augmented copies of each image:
1. Rotation
2. Brightness decrease
3. Brightness increase
"""

import os
import glob
from pathlib import Path
from PIL import Image, ImageEnhance
import random

# Configuration
DATASET_ROOT = "/home/ahmad/Desktop/haseeb_friend_project/CKD_FYP/CKDupdated-20260103T220128Z-3-001/CKDupdated"
SUPPORTED_FORMATS = {'.jpg', '.jpeg', '.png', '.JPG', '.JPEG', '.PNG'}

# Augmentation parameters
ROTATION_ANGLE = 25  # degrees (will vary ±10% randomly)
BRIGHTNESS_DECREASE = 0.7  # 70% brightness
BRIGHTNESS_INCREASE = 1.3  # 130% brightness


def collect_image_paths(root_dir):
    """
    Recursively collect all image paths in the dataset.
    Returns a list of (image_path, filename_without_ext, directory) tuples
    """
    print("🔍 Collecting all image paths from dataset...")
    image_list = []
    
    for root, dirs, files in os.walk(root_dir):
        for file in files:
            # Check if file has supported image extension
            if Path(file).suffix in SUPPORTED_FORMATS:
                full_path = os.path.join(root, file)
                image_list.append(full_path)
    
    print(f"✓ Found {len(image_list)} images total\n")
    return image_list


def augment_rotation(image, angle_variance=10):
    """Apply rotation augmentation"""
    # Add random variance to rotation angle
    angle = ROTATION_ANGLE + random.uniform(-angle_variance, angle_variance)
    return image.rotate(angle, expand=False, fillcolor='white')


def augment_brightness_decrease(image):
    """Apply brightness decrease augmentation"""
    enhancer = ImageEnhance.Brightness(image)
    return enhancer.enhance(BRIGHTNESS_DECREASE)


def augment_brightness_increase(image):
    """Apply brightness increase augmentation"""
    enhancer = ImageEnhance.Brightness(image)
    return enhancer.enhance(BRIGHTNESS_INCREASE)


def generate_augmented_images(image_paths):
    """
    Generate 3 augmented copies for each image.
    Images are saved in the same directory as the original.
    """
    total_images = len(image_paths)
    total_augmented = 0
    
    print("🎨 Generating augmented images...\n")
    print(f"{'Image':<50} {'Status':<30}")
    print("-" * 80)
    
    for idx, image_path in enumerate(image_paths, 1):
        try:
            # Get image information
            directory = os.path.dirname(image_path)
            filename = os.path.basename(image_path)
            name_without_ext = os.path.splitext(filename)[0]
            file_ext = os.path.splitext(filename)[1]
            
            # Open original image
            img = Image.open(image_path)
            
            # Generate 3 augmented versions
            augmentations = [
                ('rotation', augment_rotation(img)),
                ('brightness_decrease', augment_brightness_decrease(img)),
                ('brightness_increase', augment_brightness_increase(img))
            ]
            
            # Save augmented images
            for aug_num, (aug_type, aug_img) in enumerate(augmentations, 1):
                new_filename = f"{name_without_ext}_aug_{aug_type}{file_ext}"
                new_path = os.path.join(directory, new_filename)
                aug_img.save(new_path, quality=95)
                total_augmented += 1
            
            # Print progress
            status = f"✓ Created 3 augmented images"
            print(f"{filename:<50} {status:<30}")
            s
        except Exception as e:
            print(f"{filename:<50} ✗ Error: {str(e):<25}")
    
    print("-" * 80)
    print(f"\n✓ Augmentation Complete!")
    print(f"  • Original images: {total_images}")
    print(f"  • Augmented images created: {total_augmented}")
    print(f"  • Total images now: {total_images + total_augmented}")


def main():
    """Main execution function"""
    print("=" * 80)
    print("CKD FL Training Dataset - Data Augmentation Tool")
    print("=" * 80)
    print(f"Dataset root: {DATASET_ROOT}\n")
    
    # Check if dataset exists
    if not os.path.exists(DATASET_ROOT):
        print(f"❌ Error: Dataset not found at {DATASET_ROOT}")
        return
    
    # Step 1: Collect all image paths
    image_paths = collect_image_paths(DATASET_ROOT)
    
    if not image_paths:
        print("❌ No images found in the dataset!")
        return
    
    # Step 2: Confirm before proceeding
    print(f"Ready to augment {len(image_paths)} images")
    print(f"This will create {len(image_paths) * 3} new augmented images\n")
    
    response = input("Continue with augmentation? (yes/no): ").lower().strip()
    if response not in ['yes', 'y']:
        print("Augmentation cancelled.")
        return
    
    print()
    
    # Step 3: Generate augmented images
    generate_augmented_images(image_paths)
    
    print("\n" + "=" * 80)
    print("All done! Your dataset is now ready for training.")
    print("=" * 80)


if __name__ == "__main__":
    main()
