from PIL import Image
import bitstring

def hum_convert(value):
    units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"]
    size = 1024.0
    for i in range(len(units)):
        if (value / size) < 1:
            return f"{value:.2f} {units[i]}"
        value = value / size

def lsbEncode(source, destination, hide):
    if hide.split('.')[-1].lower() in ['jpg', 'jpeg']:
        raise TypeError(f'Can\'t save {hide.split('.')[-1].upper()} format!')
    image = Image.open(source)
    pix = image.load()
    a = bitstring.Bits(filename=hide)
    if len(a) > image.height*image.width*3:
        raise TypeError(f'The file to hide is too large!\nMax size: {hum_convert(image.height*image.width*3/8)}')
    
    iTotal = 0
    
    for i in range(image.height):
        for j in range(image.width):
            temp = list(pix[j, i])
            for k in range(3):
                temp2 = int(a[iTotal]) if iTotal<len(a) else 0
                if temp[k]%2!=temp2:
                    if temp[k]<=128:
                        temp[k]+=1
                    else:
                        temp[k]-=1
                iTotal += 1
            pix[j, i] = tuple(temp)
    
    image.save(destination)

def main():
    source = input('source> ').replace('"', '')
    destination = input('destination> ').replace('"', '')
    hide = input('hideFile> ').replace('"', '')
    lsbEncode(source, destination, hide)


if __name__ == '__main__':
    main()
