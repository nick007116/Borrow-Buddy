import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

export const uploadImageToSupabase = async (file, productTitle) => {
  const bucketName = 'Images';
  // Use product title as folder name (sanitize if needed)
  const fileName = `${productTitle}/${Date.now()}_${file.name}`;

  try {
    console.log('Uploading to Supabase:', { bucketName, fileName, file });

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      console.error('Supabase upload error:', error);
      throw new Error(`Supabase upload failed: ${error.message}`);
    }

    console.log('Supabase upload data:', data);

    // Retrieve the public URL using the returned data structure
    const { data: publicData, error: publicURLError } = supabase.storage
      .from(bucketName)
      .getPublicUrl(fileName);

    if (publicURLError) {
      console.error('Supabase getPublicUrl error:', publicURLError);
      throw new Error(`Failed to get public URL: ${publicURLError.message}`);
    }

    console.log('Supabase public URL:', publicData.publicUrl);
    return publicData.publicUrl;
  } catch (err) {
    console.error('Error in uploadImageToSupabase:', err);
    throw err;
  }
};

export const deleteImageFromSupabase = async (filePath) => {
  const bucketName = 'Images';
  try {
    const { error } = await supabase.storage
      .from(bucketName)
      .remove([filePath]);
    if (error) {
      console.error('Error deleting image from Supabase:', error);
      throw error;
    }
    console.log(`Successfully deleted image: ${filePath}`);
  } catch (err) {
    console.error('Error in deleteImageFromSupabase:', err);
    throw err;
  }
};